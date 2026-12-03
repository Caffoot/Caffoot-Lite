// Ticket management, queue updates, focus and unread receipts in isolated databases.
async function verifyTicketHeader(){
// Check ticket details and unread state against isolated HTTPS/SQLite.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net');
const {spawn,spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..', '..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'caffoot-ticket-header-'));
const database=path.join(tmp,'tickets.sqlite3');
let server,browser,base,port;
const errors=[];
function py(code,...args){const result=spawnSync('python3',['-c',code,...args],{cwd:root,encoding:'utf8'});assert.equal(result.status,0,result.stderr);return result.stdout.trim();}
function checked(message){console.log(message);}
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
 launchServer();browser=await require('playwright').chromium.launch({headless:true,executablePath:process.env.CAFFOOT_CHROMIUM_PATH||undefined});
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
 
 checked('Desktop light queue: both fictional ticket rows and individual 1 unread item badges visible, sidebar 6 unread tickets, no missing-time-zone warning (server and browser Europe/London).');
 const dialog=page.locator('.service-desk-dialog');
 const open=async id=>{await page.locator(`[data-ticket-open="${id}"]`).first().click();await dialog.locator('[data-ticket-equipment]').waitFor();};
 const close=async()=>{await dialog.getByRole('button',{name:'Close Ticket Window',exact:true}).click();await dialog.waitFor({state:'hidden'});};
 await open(ticket);
 await dialog.getByRole('heading',{name:'Equipment & Requester',exact:true}).waitFor();
 assert.equal(await dialog.locator('[data-ticket-equipment]').textContent(),'Device / Asset: Reception Laptop');
 assert.equal(await dialog.locator('[data-ticket-subtitle]').textContent(),'Requester: Alex Morgan · Open · Medium Priority');
 
 await save(`tickets/${ticket}/messages`,{body:'The shared support portal is available again. Please retry sign-in.',employeeVisible:true,attachments:[{filename:'fictional-support-steps.txt',contents:Buffer.from('Fictional support steps.').toString('base64')}]});
 await save(`tickets/${ticket}/messages`,{body:'Internal check: verified the fictional portal configuration.',employeeVisible:false});
 await dialog.locator('[data-ticket-tab="Updates"]').click();
 await dialog.getByText('Internal check: verified the fictional portal configuration.',{exact:true}).waitFor();
 await dialog.getByText('fictional-support-steps.txt',{exact:true}).waitFor();
 await page.waitForFunction(()=>document.querySelector('[data-unread-updates]')?.hidden===true);
 
 await dialog.locator('[data-ticket-tab="History"]').click();await dialog.getByRole('heading',{name:'Ticket History',exact:true}).waitFor();
 await close();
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
         combinations++;
       }
     }
   }
   await close();await page.setViewportSize({width:1440,height:1000});
 }
 checked(`${combinations} header combinations passed: Device/IT Asset, normal/long labels, Overview/Updates/History, 1440/700/390/320px, light/dark; primary heading, metadata, wrapping, close control and unchanged equipment panel checked.`);
 assert.deepEqual(errors,[]);
}
try { await main(); } finally {if(browser)await browser.close();if(server)server.kill('SIGKILL');fs.rmSync(tmp,{recursive:true,force:true});}

}
async function verifyUnreadReceipts(){
// Check ticket details and unread state against isolated HTTPS/SQLite.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net');
const {spawn,spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..', '..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'caffoot-original-unread-'));
const database=path.join(tmp,'tickets.sqlite3');
let server,browser,base,port;
const errors=[];
function py(code,...args){const result=spawnSync('python3',['-c',code,...args],{cwd:root,encoding:'utf8'});assert.equal(result.status,0,result.stderr);return result.stdout.trim();}
function receipts(){return JSON.parse(py('import sqlite3,json,sys;db=sqlite3.connect(sys.argv[1]);print(json.dumps(db.execute("SELECT * FROM service_desk_ticket_reads ORDER BY account_id,ticket_id").fetchall()))',database));}
function checked(message){console.log(message);}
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
}
try { await main(); } finally {if(browser)await browser.close();if(server)server.kill('SIGKILL');fs.rmSync(tmp,{recursive:true,force:true});}

}
async function verifyQueueAndFocus(focusOnly){
// Exercise the real Service Desk screens on a disposable HTTPS installation.
const assert = require('node:assert/strict');
const {spawn, spawnSync} = require('node:child_process');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..', '..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'caffoot-service-desk-'));
const password = 'Fictional-Batch-Three-Password!';

function python(source, ...args) {
    const result = spawnSync('python3', ['-c', source, ...args], {cwd:root, encoding:'utf8'});
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
}

async function startServer(zone, label) {
    const port = await new Promise(resolve => {
        const socket = net.createServer().listen(0, '127.0.0.1', () => {
            const number = socket.address().port;
            socket.close(() => resolve(number));
        });
    });
    const base = `https://127.0.0.1:${port}`;
    const database = path.join(temporary, label + '.sqlite');
    const seed = spawnSync('python3', ['-c',
        'import runpy; runpy.run_path("tests/fixtures/service_desk_reporting.py", run_name="__main__")',
        database, zone], {cwd: root, encoding:'utf8'});
    assert.equal(seed.status, 0, seed.stderr);
    python(`import sqlite3,sys\nfrom backend.accounts import hash_password\nfrom backend.mfa import new_secret\nwith sqlite3.connect(sys.argv[1]) as db:\n    db.execute('UPDATE accounts SET password_hash=?', (hash_password(sys.argv[2]),))\n    for (identity,) in db.execute('SELECT id FROM accounts').fetchall():\n        db.execute('UPDATE accounts SET mfa_secret=? WHERE id=?', (new_secret(), identity))\n    db.execute('DELETE FROM account_sessions')`, database, password);
    const logfile = path.join(temporary, label + '.log');
    const fd = fs.openSync(logfile, 'w');
    const server = spawn('python3', ['-c',
        'from backend import server; import sys; server.PORT = int(sys.argv[1]); server.main()', String(port)], {
        cwd:root, stdio:['ignore', fd, fd], env:{
        ...process.env, TZ:zone, CAFFOOT_DB_PATH:database, CAFFOOT_TLS_DIR:path.join(temporary, label + '-tls'),
        CAFFOOT_HOST:'127.0.0.1', CAFFOOT_SERVER_ADDRESS:'127.0.0.1', CAFFOOT_WEB_ADDRESS:base, CAFFOOT_PORT:String(port)
    }});
    fs.closeSync(fd);
    return {server, base, logfile, database, date:seed.stdout.trim()};
}

async function openServiceDesk(page) {
    const nav = page.locator('#sidebar [data-action="tab-service-desk"]');
    if (!await nav.isVisible()) {
        const group = page.locator('[aria-controls="nav-group-it"]');
        if (await group.count()) await group.click();
    }
    await nav.click();
    await page.locator('[data-report-period]:enabled').waitFor();
    await page.locator('[data-workload-status="Open"]').waitFor();
}


async function signIn(page, instance, username) {
    await page.goto(instance.base + '/setup');
    await page.getByRole('heading', {name:'Welcome Back'}).waitFor();
    await page.locator('#username').fill(username);
    await page.locator('#password').fill(password);
    await page.locator('#submit').click();
    await page.getByRole('heading', {name:'Verify Your Identity'}).waitFor();
    const code = python(`import sqlite3,sys,time\nfrom backend.mfa import code_at\nwith sqlite3.connect(sys.argv[1]) as db:\n    secret = db.execute("SELECT mfa_secret FROM accounts WHERE username=?", (sys.argv[2],)).fetchone()[0]\n    print(code_at(secret, time.time()))`, instance.database, username);
    await page.locator('#code').fill(code);
    await page.locator('#app[aria-busy="false"]').waitFor();
    await openServiceDesk(page);
}

async function signOut(page, instance) {
    assert.equal((await page.request.get(instance.base + '/api/session')).status(), 200);
    await page.getByRole('button', {name:'Open My Account'}).click();
    const logout = page.waitForResponse(response => response.url() === instance.base + '/api/logout' && response.request().method() === 'POST');
    await page.locator('#next-account-signout').press('Enter');
    const response = await logout;
    assert.ok(response.ok(), 'Sign-out HTTP status: ' + response.status());
    await page.getByRole('heading', {name:'Welcome Back'}).waitFor();
    assert.equal((await page.request.get(instance.base + '/api/session')).status(), 401);
}

async function waitForPreference(page, instance, expected) {
    for (let attempt=0; attempt<40; attempt++) {
        const response = await page.request.get(instance.base + '/api/service-desk/it/report');
        assert.equal(response.status(), 200);
        const result = await response.json();
        if (JSON.stringify(result.preference) === JSON.stringify(expected)) return result;
        await new Promise(resolve=>setTimeout(resolve,100));
    }
    assert.fail('Saved reporting preference did not match ' + JSON.stringify(expected));
}


async function verifyQueueRefresh(page, browser, instance) {
    const second = await browser.newContext({ignoreHTTPSErrors:true, viewport:{width:1440,height:960}});
    const sam = await second.newPage();
    const errors = [];
    sam.on('pageerror', error=>errors.push(error.message));
    const queueURL = url => new URL(url).pathname === '/api/service-desk/it/tickets';
    const reportURL = url => new URL(url).pathname === '/api/service-desk/it/report';
    const rows = page.locator('[data-ticket-rows]');
    const count = page.locator('[data-ticket-count]');
    const open = page.locator('[data-workload-status="Open"] strong');
    const status = page.locator('#ticket-queue-filters [name="status"]');
    const sort = page.locator('[name="sort"][form="ticket-queue-filters"]');
    const search = page.locator('#service-desk-search');
    const report = page.locator('.service-desk-report');
    const subject = 'Batch 3 external ticket';
    // Check queue geometry, restoring the original scroll position.
    async function checkQueueLayout(name, target = rows) {
        const previousScroll = await page.evaluate(() => {
            const ancestors = [];
            for (let el = document.querySelector('#service-desk-queue'); el; el = el.parentElement) {
                ancestors.push([el.scrollLeft, el.scrollTop]);
            }
            return {ancestors, x: window.scrollX, y: window.scrollY};
        });
        try {
            await page.locator('#service-desk-queue').evaluate(el => el.scrollIntoView({block:'start', behavior:'instant'}));
            for (const locator of [count, status, sort, target]) {
                const box = await locator.boundingBox();
                const viewport = page.viewportSize();
                assert.ok(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width + 1 && box.y + box.height <= viewport.height + 1, 'Queue content is outside the viewport: ' + name);
            }

        } finally {
            await page.evaluate(({ancestors,x,y}) => {
                let el = document.querySelector('#service-desk-queue');
                for (const [left,top] of ancestors) {
                    if (!el) break;
                    el.scrollTo({left,top,behavior:'instant'});
                    el = el.parentElement;
                }
                window.scrollTo({left:x,top:y,behavior:'instant'});
            }, previousScroll);
        }
    }
    let queueRequests = 0, reportRequests = 0;
    const returnToTab = target => target.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    const blur = target => target.evaluate(()=>document.activeElement?.blur());
    const nextQueue = target => target.waitForResponse(response=>queueURL(response.url()) && response.request().method()==='GET');
    const waitIdle = target => target.locator('.service-desk-page:not([aria-busy])').waitFor();
    const change = async (locator,value) => {
        const done = nextQueue(page);
        await locator.selectOption(value);
        await done;
        await waitIdle(page);
        await blur(page);
    };
    async function mutate(path, payload) {
        // Execute the same protected API used by the UI, in the genuine second session.
        return sam.evaluate(async ({path,payload})=>{
            const session = await fetch('/api/session',{cache:'no-store'});
            if (!session.ok) throw Error('Second session unavailable: '+session.status);
            const {csrf_token} = await session.json();
            const response = await fetch('/api/service-desk/it/'+path,{method:'POST',
                headers:{'Content-Type':'application/json','X-CSRF-Token':csrf_token},body:JSON.stringify(payload)});
            if (!response.ok) throw Error('Ticket mutation failed: '+response.status+' '+(await response.json()).error);
            return response.json();
        },{path,payload});
    }
    try {
        await signIn(sam,instance,'Sam Taylor');
        await page.bringToFront();
        await waitIdle(page);
        await change(sort,'oldest');
        await change(status,'Open');
        assert.equal(await page.evaluate(()=>document.hidden),false);
        const before = Number(await open.innerText());
        const historical = await report.locator('[data-report-metric]').allTextContents();
        const savedDates = await report.locator('.caffoot-uk-date-text').evaluateAll(inputs=>inputs.map(input=>input.value));
        const track = request=>{
            if (request.method()!=='GET') return;
            if (queueURL(request.url())) queueRequests++;
            if (reportURL(request.url())) reportRequests++;
        };
        page.on('request',track);
        const ticket = await mutate('tickets',{equipmentKind:'device',equipmentId:'equipment-0',categoryId:4,
            subject,description:'Created in the second authenticated session.'});
        assert.ok(ticket.id);
        // Reporting period focus alone must not block the real 30-second interval.
        const retainedPeriod=report.locator('[data-report-period]');
        const selectedPeriod=await retainedPeriod.inputValue();
        await retainedPeriod.focus();
        await rows.getByText(subject,{exact:true}).waitFor({timeout:45000});
        assert.ok(await retainedPeriod.evaluate(el=>document.activeElement===el));
        assert.equal(await retainedPeriod.inputValue(),selectedPeriod);
        await blur(page);
        assert.equal(Number(await open.innerText()),before+1);
        assert.equal(await status.inputValue(),'Open');
        assert.equal(await sort.inputValue(),'oldest');
        assert.deepEqual(await report.locator('[data-report-metric]').allTextContents(),historical);
        assert.deepEqual(await report.locator('.caffoot-uk-date-text').evaluateAll(inputs=>inputs.map(input=>input.value)),savedDates);

        await checkQueueLayout('queue-auto-created', rows.getByText(subject,{exact:true}));
        // Hidden tab: suspend queue requests through a full refresh interval.
        await page.evaluate(()=>{
            Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});
            document.dispatchEvent(new Event('visibilitychange'));
        });
        const hiddenCount = queueRequests;
        const detail = await sam.evaluate(async id=>await (await fetch('/api/service-desk/it/tickets/'+id,{cache:'no-store'})).json(),ticket.id);
        await mutate('tickets/'+ticket.id+'/close',{resolutionNote:'Resolved in the second authenticated session.',expectedUpdatedAt:detail.updatedAt});
        await page.waitForTimeout(31000);
        assert.equal(queueRequests,hiddenCount,'Hidden page must not poll the queue');
        assert.equal(Number(await open.innerText()),before+1);
        await page.evaluate(()=>{
            delete document.hidden;
            document.dispatchEvent(new Event('visibilitychange'));
        });
        await rows.getByText(subject,{exact:true}).waitFor({state:'hidden',timeout:5000});
        assert.equal(Number(await open.innerText()),before);

        await checkQueueLayout('queue-auto-closed');
        // A search control in use and an open Create Ticket draft must not be disrupted.
        await search.focus();
        let requests = queueRequests;
        await returnToTab(page);
        await page.waitForTimeout(500);
        assert.equal(queueRequests,requests,'Do not refresh while editing a filter');
        assert.equal(await search.evaluate(el=>document.activeElement===el),true);
        await blur(page);
        await page.locator('[data-ticket-create]').click();
        const draft = page.locator('#service-desk-create-form [name="subject"]');
        await draft.fill('Unsaved draft must remain');
        requests = queueRequests;
        await returnToTab(page);
        await page.waitForTimeout(500);
        assert.equal(queueRequests,requests,'Do not refresh under an open ticket form');
        assert.equal(await draft.inputValue(),'Unsaved draft must remain');
        // Discard the fixture draft through the normal cancel/confirmation path.
        page.on('dialog',dialog=>dialog.accept());
        await page.locator('.service-desk-dialog [data-ticket-footer]').getByRole('button',{name:'Cancel',exact:true}).click();
        const discard = page.getByRole('button',{name:/Discard/i});
        if (await discard.isVisible()) await discard.click();
        await page.locator('.service-desk-dialog').waitFor({state:'hidden'});
        await blur(page);
        // Failed automatic request leaves the last successful rows and workload intact.
        const beforeFailure = await rows.innerText();
        const workload = await page.locator('[data-ticket-workload]').innerText();
        await page.route(url=>queueURL(url.href),route=>route.fulfill({status:503,json:{error:'Fictional transient failure'}}),{times:1});
        await returnToTab(page);
        await page.getByText('Automatic refresh failed. Retrying…',{exact:false}).waitFor();
        assert.equal(await rows.innerText(),beforeFailure);
        assert.equal(await page.locator('[data-ticket-workload]').innerText(),workload);
        await checkQueueLayout('workload-refresh-retry');
        await returnToTab(page);
        await page.getByText('Automatic refresh failed. Retrying…',{exact:false}).waitFor({state:'hidden'});
        // A delayed older background result must not overwrite a newer filter response.
        let release, started, completed;
        const gate = new Promise(resolve=>{release=resolve;});
        const requested = new Promise(resolve=>{started=resolve;});
        const finished = new Promise(resolve=>{completed=resolve;});
        await page.route(url=>queueURL(url.href),async route=>{
            try {
                const response = await route.fetch();
                started();
                await gate;
                try { await route.fulfill({response}); } catch (_) { /* superseded request aborted */ }
            } finally { completed(); }
        },{times:1});
        await returnToTab(page);
        try {
            await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('Delayed queue request not started')),10000))]);
            await change(status,'Closed');
            await rows.getByText(subject,{exact:true}).waitFor();
        } finally { release(); }
        await finished;
        assert.equal(await status.inputValue(),'Closed');
        assert.ok(await rows.getByText(subject,{exact:true}).isVisible());
        assert.equal(reportRequests,0,'Queue refresh must not request historical reports');
        // Leaving Service Desk removes the timer; returning to the browser tab does not restart it.
        await page.getByRole('button',{name:'Open My Account'}).click();
        await page.locator('.service-desk-page').waitFor({state:'detached'});
        requests = queueRequests;
        await returnToTab(page);
        await page.waitForTimeout(31000);
        assert.equal(queueRequests,requests,'Departed Service Desk page must not poll');
        page.off('request',track);
        // Actual permission withdrawal from Sam's isolated fixture account.
        await sam.bringToFront();
        await waitIdle(sam);
        await blur(sam);
        python("import sqlite3,sys\nwith sqlite3.connect(sys.argv[1]) as db:\n    db.execute(\"DELETE FROM account_permission_overrides WHERE account_id=2 AND section='Service Desk'\")",instance.database);
        const denied = await second.request.get(instance.base+'/api/service-desk/it/tickets');
        assert.equal(denied.status(),403,'Protected endpoint must deny withdrawn rights');
        await returnToTab(sam);
        await sam.getByText('You no longer have permission for this Service Desk action.',{exact:true}).first().waitFor();
        assert.equal(await sam.locator('[data-ticket-rows] tr').count(),0);
        assert.equal(await sam.locator('[data-ticket-workload] button').count(),0);
        assert.ok(await sam.locator('[data-ticket-create]').isHidden());
        const samQueueRequests = [];
        sam.on('request',request=>{if(queueURL(request.url())) samQueueRequests.push(request.url());});
        await returnToTab(sam);
        await sam.waitForTimeout(1000);
        assert.deepEqual(samQueueRequests,[]);
        assert.deepEqual(await sam.locator('[data-report-metric]').allTextContents(),['—','—','—','—']);
        assert.equal(await sam.locator('[data-report-technicians] tr').count(),1);
        assert.equal((await sam.locator('[data-report-technicians]').innerText()).trim(),'—');
        // Expire Alex's actual fixture session while the IT queue is open.
        await page.bringToFront();
        await openServiceDesk(page);
        await waitIdle(page);
        await blur(page);
        python("import sqlite3,sys\nwith sqlite3.connect(sys.argv[1]) as db:\n    db.execute('DELETE FROM account_sessions WHERE account_id=1')",instance.database);
        assert.equal((await page.request.get(instance.base+'/api/session')).status(),401);
        const expired = nextQueue(page);
        await returnToTab(page);
        assert.equal((await expired).status(),401);
        await page.locator('#message').getByText('Your Session Has Ended').waitFor();
        assert.equal(new URL(page.url()).pathname,'/setup');
        assert.equal(await page.locator('[data-ticket-rows]').count(),0);
        assert.equal(await page.locator('[data-ticket-workload]').count(),0);
        const expiredRequests = [];
        page.on('request',request=>{if(queueURL(request.url())) expiredRequests.push(request.url());});
        await returnToTab(page);
        await page.waitForTimeout(1000);
        assert.deepEqual(expiredRequests,[]);
        await signIn(page,instance,'Alex Morgan');
        assert.ok(await page.locator('[data-ticket-workload] button').first().isVisible());
        console.log('Expired IT queue session redirects to approved sign-in, removes old queue and restarts only after genuine reauthentication.');
        assert.deepEqual(errors,[]);
        console.log('Automatic IT queue/workload refresh passed: genuine two-session mutations, real interval, hidden/departed page pause, return refresh, retained filters/report/draft, transient failure recovery, stale-response cancellation and actual permission withdrawal.');
    } finally { await second.close(); }
}

// Positive regression for #482: the reporting select is outside the refreshed queue.
async function verifyRetainedFocus(page,browser,instance){
    const second=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:960}});
    const sam=await second.newPage();
    try{
        await signIn(sam,instance,'Sam Taylor');
        await page.bringToFront();
        const period=page.locator('[data-report-period]');
        const report=page.locator('.service-desk-report');
        const rows=page.locator('[data-ticket-rows]');
        const open=page.locator('[data-workload-status="Open"] strong');
        await page.locator('.service-desk-page:not([aria-busy])').waitFor();
        await period.focus();
        await period.selectOption('today');
        await report.locator('[data-report-period]:enabled').waitFor();
        await page.locator('.service-desk-report:not([aria-busy])').waitFor();
        const naturallyRetained=await period.evaluate(el=>document.activeElement===el);
        // A browser may blur after changing a select; test the retained-focus
        // condition explicitly, and report whether the normal interaction did so.
        if(!naturallyRetained)await period.focus();
        assert.ok(await period.evaluate(el=>document.activeElement===el));
        assert.equal(await page.evaluate(()=>document.hidden),false);
        const before=Number(await open.innerText());
        const subject='Retained focus regression ticket';
        const queueRequests=[],reportRequests=[];
        const historical=await report.locator('[data-report-metric]').allTextContents();
        const track=request=>{
            if(request.method()!=='GET')return;
            const pathname=new URL(request.url()).pathname;
            if(pathname==='/api/service-desk/it/tickets')queueRequests.push(request.url());
            if(pathname==='/api/service-desk/it/report')reportRequests.push(request.url());
        };
        page.on('request',track);
        const result=await sam.evaluate(async subject=>{
            const session=await fetch('/api/session',{cache:'no-store'});
            if(!session.ok)throw Error('Second session unavailable: '+session.status);
            const {csrf_token}=await session.json();
            const response=await fetch('/api/service-desk/it/tickets',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf_token},body:JSON.stringify({equipmentKind:'device',equipmentId:'equipment-0',categoryId:4,subject,description:'Fictional second-session refresh regression.'})});
            if(!response.ok)throw Error('Diagnostic mutation failed: '+response.status);
            return response.json();
        },subject);
        assert.ok(result.id);
        // No navigation, blur or synthetic visibility event: wait for the real timer.
        await rows.getByText(subject,{exact:true}).waitFor({timeout:45000});
        assert.equal(await page.evaluate(()=>document.hidden),false);
        assert.ok(await period.evaluate(el=>document.activeElement===el),'Refresh must preserve reporting focus');
        assert.equal(Number(await open.innerText()),before+1);
        assert.equal(await period.inputValue(),'today');
        assert.ok(queueRequests.length>0);
        assert.deepEqual(await report.locator('[data-report-metric]').allTextContents(),historical);
        assert.deepEqual(reportRequests,[],'Queue refresh must not fetch historical reports');
        console.log(JSON.stringify({naturallyRetained,queueRequests:queueRequests.length,workloadBefore:before,workloadAfter:Number(await open.innerText()),period:await period.inputValue(),reportRequests:reportRequests.length}));
        // Keep the existing guards on all other controls and active forms.
        const resume=()=>page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
        const protectedControls=[
            page.locator('#service-desk-search'),
            page.locator('#ticket-queue-filters [name="status"]')
        ];
        await period.selectOption('custom');
        await report.locator(':scope [data-report-dates]:not([hidden])').waitFor();
        await page.locator('.service-desk-report:not([aria-busy])').waitFor();
        protectedControls.push(report.locator('.caffoot-uk-date-text').first());
        for(const control of protectedControls){
            await control.focus();
            const requests=queueRequests.length;
            await resume();
            await page.waitForTimeout(500);
            assert.equal(queueRequests.length,requests,'Other editing controls must continue blocking refresh');
            assert.ok(await control.evaluate(el=>document.activeElement===el));
        }
        await page.locator('[data-ticket-create]').click();
        const draft=page.locator('#service-desk-create-form [name="subject"]');
        await draft.fill('Unsaved fictional draft');
        const requests=queueRequests.length;
        await resume();
        await page.waitForTimeout(500);
        assert.equal(queueRequests.length,requests,'Open ticket form must continue blocking refresh');
        assert.equal(await draft.inputValue(),'Unsaved fictional draft');
        page.off('request',track);
        console.log('Reporting period focus retained through real automatic refresh; historical metrics and editing safeguards preserved.');
    }finally{await second.close();}
}

async function run() {
    let instance, browser;
    try {
        instance = await startServer('Europe/London','ticket-management');
        browser = await chromium.launch({headless:true, executablePath:process.env.CAFFOOT_CHROMIUM_PATH || undefined});
        const context = await browser.newContext({ignoreHTTPSErrors:true, viewport:{width:1440,height:960}});
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error=>errors.push(error.message));
        let healthy = false;
        for (let attempt=0; attempt<60 && instance.server.exitCode===null; attempt++) {
            try { if ((await context.request.get(instance.base+'/health',{timeout:500})).ok()) { healthy=true; break; } } catch (_) {}
            await new Promise(resolve=>setTimeout(resolve,150));
        }
        assert.ok(healthy, fs.readFileSync(instance.logfile,'utf8'));
        await signIn(page,instance,'Alex Morgan');
        if(focusOnly){
            await verifyRetainedFocus(page,browser,instance);
            assert.deepEqual(errors,[]);
            await context.close();
            return;
        }
        const report = page.locator('.service-desk-report');
        const period = report.locator('[data-report-period]');
        const visible = report.locator('.caffoot-uk-date-text');
        const sources = report.locator('[data-report-dates] input[type="date"]');
        await period.selectOption('custom');
        await visible.first().fill('01/01/2020');
        await visible.first().press('Tab');
        await visible.last().fill('01/01/2020');
        await visible.last().press('Tab');
        await report.locator('[data-report-metric="average"]').waitFor();
        const saved = {period:'custom',from:'2020-01-01',to:'2020-01-01'};
        const result = await waitForPreference(page,instance,saved);
        assert.deepEqual(result.counts,{created:0,closed:0,reopened:0});
        await signOut(page,instance);
        await signIn(page,instance,'Alex Morgan');
        assert.equal(await period.inputValue(),'custom');
        assert.equal(await sources.count(),2);
        const underlying = await sources.evaluateAll(inputs=>inputs.map(input=>input.value));
        const displayed = await visible.evaluateAll(inputs=>inputs.map(input=>input.value));
        assert.deepEqual(underlying,['2020-01-01','2020-01-01']);
        assert.deepEqual(await report.locator('[data-report-metric]').allTextContents(),['0','0','0','—']);
        console.log(JSON.stringify({underlying,displayed,preference:(await waitForPreference(page,instance,saved)).preference,chromium:browser.version()}));
            assert.deepEqual(displayed,['01/01/2020','01/01/2020']);

            const ukDate = instance.date.split('-').reverse().join('/');
            // Start with a different technician: their preference must not inherit Alex's.
            await signOut(page,instance);
            await signIn(page,instance,'Sam Taylor');
            assert.equal(await period.inputValue(),'this-month');
            const populated = {period:'custom',from:instance.date,to:instance.date};
            await period.selectOption('custom');
            assert.equal(await visible.last().inputValue(),ukDate,'Default To date must be visible');
            await visible.first().fill(ukDate);
            await visible.first().press('Tab');
            await visible.last().fill(ukDate);
            await visible.last().press('Tab');
            const populatedResult = await waitForPreference(page,instance,populated);
            assert.deepEqual(populatedResult.counts,{created:4,closed:2,reopened:1});
            await signOut(page,instance);
            await signIn(page,instance,'Sam Taylor');
            assert.equal(await period.inputValue(),'custom');
            assert.deepEqual(await sources.evaluateAll(inputs=>inputs.map(input=>input.value)),[instance.date,instance.date]);
            assert.deepEqual(await visible.evaluateAll(inputs=>inputs.map(input=>input.value)),[ukDate,ukDate]);
            const weekend = [0,6].includes(new Date(instance.date).getUTCDay());
            assert.deepEqual(await report.locator('[data-report-metric]').allTextContents(),['4','2','1',weekend?'0h 0m':'1h 0m']);

            await signOut(page,instance);
            await signIn(page,instance,'Alex Morgan');
            assert.equal(await period.inputValue(),'custom');
            assert.deepEqual(await visible.evaluateAll(inputs=>inputs.map(input=>input.value)),['01/01/2020','01/01/2020']);
            assert.deepEqual(await report.locator('[data-report-metric]').allTextContents(),['0','0','0','—']);
            assert.deepEqual((await waitForPreference(page,instance,saved)).counts,{created:0,closed:0,reopened:0});
            console.log('Empty and populated custom dates restored after real sign-out and sign-in; independent technician preferences verified.');
            await verifyQueueRefresh(page,browser,instance);
        assert.deepEqual(errors,[]);
        await context.close();
    } finally {
        if (browser) await browser.close();
        if (instance) instance.server.kill();
        fs.rmSync(temporary,{recursive:true,force:true});
    }
}
await run();

}

async function main(){
 await verifyQueueAndFocus(false);
 await verifyQueueAndFocus(true);
 await verifyTicketHeader();
 await verifyUnreadReceipts();
}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
