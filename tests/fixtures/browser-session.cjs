// Shared disposable HTTPS/SQLite setup for feature browser journeys.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const testPort = process.env.CAFFOOT_TEST_PORT || '8080';
const address = 'https://127.0.0.1:' + testPort;
function python(code, args = []) {
  const result = spawnSync('python3', ['-c', code, ...args], {cwd: root, encoding: 'utf8'});
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}
function mfaCode(secret) {
  return python('from backend.mfa import code_at; import sys,time; print(code_at(sys.argv[1],time.time()))', [secret]);
}
async function state(page) {
  return page.evaluate(async () => {
    const response = await fetch('/api/inventory/state', {cache: 'no-store', headers: {'X-Caffoot-Connections':'41'}});
    if (!response.ok) throw Error('SQLite inventory unavailable: ' + response.status);
    return response.json();
  });
}
async function persisted(page, test, label) {
  for (let attempt = 0; attempt < 45; attempt++) {
    const value = await state(page);
    if (test(value)) return value;
    await page.waitForTimeout(200);
  }
  throw Error(label + ' not saved centrally; toast: ' + await page.locator('#toast-message').textContent());
}
async function run(check, {fresh = false, prepare, profile = 'browser'} = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'caffoot-browser-'));
  const logfile = path.join(tmp, 'server.log');
  let server, browser;
  try {
    if (!fresh) {
      const result = spawnSync('python3', ['tests/fixtures/browser_inventory.py', tmp, profile], {cwd: root, encoding: 'utf8'});
      assert.equal(result.status, 0, result.stderr);
    }
    const log = fs.openSync(logfile, 'w');
    const serverArguments = process.env.CAFFOOT_TEST_PORT
      ? ['-c', 'import os; import backend.server as server; server.PORT=int(os.environ["CAFFOOT_TEST_PORT"]); server.main()']
      : ['-m', 'backend.server'];
    server = spawn('python3', serverArguments, {cwd: root, stdio: ['ignore', log, log], env: {
      ...process.env, PYTHONDONTWRITEBYTECODE: '1', CAFFOOT_DB_PATH: path.join(tmp, 'inventory.sqlite3'),
      CAFFOOT_TLS_DIR: path.join(tmp, 'tls'), CAFFOOT_WEB_ADDRESS: address,
      CAFFOOT_SERVER_ADDRESS: '127.0.0.1', CAFFOOT_PORT: testPort, CAFFOOT_HOST: '127.0.0.1'
    }});
    fs.closeSync(log);
    const engine = process.env.CAFFOOT_BROWSER_ENGINE || 'chromium';
    assert(['chromium', 'firefox', 'webkit'].includes(engine), 'Unknown browser engine');
    browser = await require('playwright')[engine].launch({headless: true,
      ...(engine === 'chromium' ? {executablePath: process.env.CAFFOOT_CHROMIUM_PATH || undefined, args: ['--no-sandbox']} : {})});
    const context = await browser.newContext({ignoreHTTPSErrors: true, viewport: {width: 1440, height: 950}, locale: 'en-GB'});
    await context.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//, route => route.abort());
    let ready = false;
    for (let attempt = 0; attempt < 60; attempt++) {
      if (server.exitCode !== null) throw Error('Disposable server exited');
      try { ready = (await context.request.get(address + '/health', {timeout: 1000})).ok(); if (ready) break; } catch {}
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    assert(ready, 'Disposable HTTPS server did not start');
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const credentials = fresh ? null : JSON.parse(fs.readFileSync(path.join(tmp, 'test-credentials.json')));
    if (credentials) {
      const response = await context.request.post(address + '/api/login', {headers: {Origin: address}, data: {
        username: credentials.username, password: credentials.password, mfa_code: mfaCode(credentials.secret)
      }});
      assert.equal(response.status(), 200, await response.text());
      if (profile !== 'browser') {
        const session = await (await context.request.get(address + '/api/session')).json();
        for (const feature of ['devices', 'ipam', 'racks']) {
          const enabled = await context.request.post(address + '/api/settings/features', {headers: {Origin: address, 'X-CSRF-Token': session.csrf_token}, data: {feature, enabled: true}});
          assert.equal(enabled.status(), 200, await enabled.text());
        }
      }
      await page.goto(address + '/inventory');
      await page.locator('#app[aria-busy="false"]').waitFor();
    }
    if (profile === 'placement') {
      const identityPath = path.join(tmp, 'placement-sessions.json');
      const identity = JSON.parse(fs.readFileSync(identityPath));
      // Match the fixture’s owner proof to the authenticated context used by this journey.
      const current = await (await context.request.get(address + '/api/session')).json();
      identity.csrf = current.csrf_token;
      identity.owner = (await context.cookies(address)).find(cookie => cookie.name === identity.cookie).value;
      fs.writeFileSync(identityPath, JSON.stringify(identity));
    }
    const session = {page, context, browser, credentials, tmp, address, errors, python, mfaCode};

    if (prepare) {
      await prepare(session);
      await page.reload();
      await page.locator('#app[aria-busy="false"]').waitFor();
    }
    await check(session);
    assert.deepEqual(errors, [], 'Browser JavaScript errors');
  } catch (error) {
    if (fs.existsSync(logfile)) console.error(fs.readFileSync(logfile, 'utf8').slice(-13000));
    throw error;
  } finally {
    await browser?.close();
    if (server && server.exitCode === null) {
      const stopped = new Promise(resolve => server.once('exit', resolve));
      server.kill('SIGTERM');
      await stopped;
    }
    fs.rmSync(tmp, {recursive: true, force: true});
  }
}

// Check the actual responsive strip rather than scroll the selected tab into view.
// Device detail tab counts vary with record type and permission; do not invent missing tabs.
async function checkResponsiveTabStrip(page,strip,{narrowRows,naturalWrap=false,wrap=false,footer}={}){
  await strip.waitFor();
  const labels=await strip.getByRole('tab').allTextContents();
  assert.ok(labels.length>=2);
  for(const theme of ['light','dark']){
    await page.evaluate(value=>caffootSetTheme(value),theme);
    for(const width of [1440,390,320]){
      await page.setViewportSize({width,height:width===1440?950:844});
      const geometry=await strip.evaluate(el=>{
        const bounds=el.getBoundingClientRect();
        const tabs=[...el.querySelectorAll('[role="tab"]')].filter(tab=>!tab.hidden).map(tab=>{
          const b=tab.getBoundingClientRect();
          return {label:tab.textContent,width:b.width,height:b.height,top:b.top,
            fits:b.left>=bounds.left-1&&b.right<=bounds.right+1,
            overflow:tab.scrollWidth-tab.clientWidth};
        });
        const style=getComputedStyle(el);
        const available=el.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
        const gap=parseFloat(style.columnGap)||0;
        return {tabs,available,gap,stripWidth:bounds.width,rows:new Set(tabs.map(t=>Math.round(t.top))).size,
          overflow:el.scrollWidth-el.clientWidth};
      });
      const diagnostic=JSON.stringify({width,theme,geometry});
      assert.deepEqual(geometry.tabs.map(tab=>tab.label),labels,diagnostic);
      assert.ok(geometry.tabs.every(tab=>tab.fits&&tab.overflow<=1)&&geometry.overflow<=1,diagnostic);
      if(width===1440)assert.equal(geometry.rows,1,diagnostic);
      else {
        assert.ok(geometry.tabs.every(tab=>tab.height>=44),diagnostic);
        if(narrowRows!==undefined)assert.equal(geometry.rows,narrowRows,diagnostic);
        if(naturalWrap){
          // With natural wrapping, require the actual row arrangement to follow the available space.
          // Do not require an artificial second row when all full-width tabs fit together.
          assert.ok(geometry.rows>=1&&geometry.rows<=2,diagnostic);
          const needed=geometry.tabs.reduce((total,tab)=>total+tab.width,0)+geometry.gap*(geometry.tabs.length-1);
          if(needed>geometry.available+1)assert.equal(geometry.rows,2,diagnostic);
          if(needed<geometry.available-1)assert.equal(geometry.rows,1,diagnostic);
        }
        if(wrap)assert.ok(geometry.rows>=2,diagnostic);
        if(footer){
          const box=await footer.boundingBox();
          assert.ok(box&&box.y>=0&&box.y+box.height<=844+1,diagnostic);
        }
      }
      if(width===390){
        const tabs=strip.getByRole('tab');
        await tabs.last().click();
        assert.equal(await tabs.last().getAttribute('aria-selected'),'true');
        await tabs.first().click();
        assert.equal(await tabs.first().getAttribute('aria-selected'),'true');
      }
    }
  }
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(()=>caffootSetTheme('light'));
}

module.exports = {run, mfaCode, state, persisted, checkResponsiveTabStrip};

// Pause a genuine request before it reaches the disposable application.
async function observePendingValidation(page, url, submit, feedback) {
  let release, finish;
  const gate=new Promise(resolve=>{release=resolve;});
  const forwarded=new Promise(resolve=>{finish=resolve;});
  const routed=page.waitForRequest(r=>r.url()===url&&r.method()==='POST');
  await page.route(url,async route=>{
    await gate;
    try{await route.continue();}
    finally{finish();}
  },{times:1});
  await submit();
  await routed;
  try{
    assert.ok(await feedback.isVisible(),'Validation stays visible until the real request is rechecked.');
  } finally{
    release();
    await forwarded;
  }
}
module.exports.observePendingValidation=observePendingValidation;

// Restore the parent draft shape used before the general hardware action was removed.
async function resumeInterfaces(page,names){
  await page.evaluate(async names=>{
    const draft=captureDeviceFormDraft();
    const network=draft.networkingDraft||{};
    if(!network.networkInterfaces){
      network.networkInterfaces=[];
      if(draft.primaryIp){
        const address={id:newInventoryChildId(),address:draft.primaryIp,family:4,mode:'managed',
          subnetId:draft.subnetId||getSubnetForIp(draft.primaryIp).id};
        network.networkInterfaces.push({id:newInventoryChildId(),name:null,addresses:[address]});
        network.primaryAddressId=address.id;
      }
    }
    for(const name of names)network.networkInterfaces.push({id:newInventoryChildId(),name,addresses:[]});
    draft.networkingDraft=network;
    deviceFormDraft=draft;
    await openDeviceModal(draft.deviceId,draft);
  },names);
  await page.locator('#device-interface-hardware [data-network-interface]').first().waitFor({state:'attached'});
  assert.equal(await page.locator('#device-interface-hardware [data-network-edit="add-interface"]').count(),0);
}
module.exports.resumeInterfaces=resumeInterfaces;
