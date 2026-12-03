// Shared disposable HTTPS/SQLite setup for feature browser journeys.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const address = 'https://127.0.0.1:8080';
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
    const response = await fetch('/api/inventory/state', {cache: 'no-store'});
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
async function modal(page, name) {
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.waitForFunction(() => document.querySelector('#modal-container')?.classList.contains('hidden'));
  await page.evaluate(name => {
    if (typeof window[name] !== 'function') throw Error('Missing application modal ' + name);
    window[name]();
  }, name);
}
async function run(check, {seed, fresh = false, prepare, profile = 'browser'} = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'caffoot-browser-'));
  const logfile = path.join(tmp, 'server.log');
  let server, browser;
  try {
    if (!fresh) {
      const result = spawnSync('python3', ['tests/fixtures/browser_inventory.py', tmp, profile], {cwd: root, encoding: 'utf8'});
      assert.equal(result.status, 0, result.stderr);
      if (seed) await seed(tmp);
    }
    const log = fs.openSync(logfile, 'w');
    server = spawn('python3', ['-m', 'backend.server'], {cwd: root, stdio: ['ignore', log, log], env: {
      ...process.env, PYTHONDONTWRITEBYTECODE: '1', CAFFOOT_DB_PATH: path.join(tmp, 'inventory.sqlite3'),
      CAFFOOT_TLS_DIR: path.join(tmp, 'tls'), CAFFOOT_WEB_ADDRESS: address,
      CAFFOOT_SERVER_ADDRESS: '127.0.0.1', CAFFOOT_PORT: '8080', CAFFOOT_HOST: '127.0.0.1'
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
    const session = {page, context, browser, credentials, out: tmp, folder: tmp, fixtureDirectory: tmp, tmp, root, address, errors, python, mfaCode};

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
module.exports = {run, root, address, python, mfaCode, state, persisted, modal};

async function prepareStaffEquipment(session) {
 const {context,address}=session;
 const current=await(await context.request.get(address+'/api/session')).json();
 const headers={Origin:address,'X-CSRF-Token':current.csrf_token};
 const save=async(route,data)=>{const r=await context.request.post(address+route,{headers,data});assert.equal(r.status(),200,await r.text());return r.json();};
 const department=(await save('/api/departments',{name:'Fictional Operations'})).department;
 const other=(await save('/api/departments',{name:'Fictional Facilities'})).department;
 const person=(await save('/api/staff-members',{firstName:'Morgan',lastName:'Reed',email:'morgan@example.test',departmentId:department.id,login:{username:'morgan.reed',password:'Fictional-Password-2026!'}})).staffMember;
 const deviceId='correction-printer';await save('/api/devices/create',{record:{id:deviceId,name:'Fictional Shared Printer',type:'Printer',status:'Active',primaryIp:'',typeDetails:{},mountType:'Desktop'}});
 await save('/api/devices/create',{record:{id:'correction-laptop',name:'Fictional Personal Laptop',type:'Laptop',status:'Active',primaryIp:'',typeDetails:{},mountType:'Desktop'}});
 await save('/api/equipment/assignments',{recipientKind:'staff',recipientId:person.id,devices:[{id:'correction-laptop',revision:0}]});

Object.assign(session,{department,other,person,deviceId});
}
module.exports.prepareStaffEquipment=prepareStaffEquipment;
