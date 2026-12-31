// Use the real Settings shell and control just the readings and the browser clock.
const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');

run(async ({page, context, address}) => {
  const path = '/api/settings/server-health';
  const real = await context.request.get(address + path);
  assert.equal(real.status(), 200);
  const reading = {...await real.json(), uptime: 100, interfaces: [{name:'eth0', state:'up', ipv4:'192.0.2.2'}],
    resources: {cpuMicros: 1000000, cpuLimit: 0.5, allowedCpus: 2, memoryUsed: 384 * 1024 ** 2, memoryLimit: 2 * 1024 ** 3,
      systemMemoryTotal: 8 * 1024 ** 3, systemMemoryAvailable: 5 * 1024 ** 3},
    storage: {used: 30, total: 100, available: 65}};
  let calls = 0, reply = () => ({json:reading});
  await page.route('**' + path, async route => {
    calls++;
    const response = await reply();
    await route.fulfill(response);
  });
  await page.locator('#sidebar-settings-button').click();
  await page.locator('[data-tab="maintenance"]').click();
  const start = new Date('2026-12-28T10:00:00Z');
  await page.clock.install({time:start});
  await page.clock.pauseAt(new Date(+start + 1000));
  assert.equal(calls, 0);
  const panel = page.locator('#server-health');
  const refresh = panel.getByRole('button', {name:'Refresh'});
  const field = key => panel.locator('[data-health="' + key + '"]');
  const updated = panel.locator('#health-updated');
  await page.keyboard.press('ArrowRight');
  await field('cpu').getByText('Measuring…').waitFor();
  assert.equal(await page.evaluate(() => document.activeElement.id), 'server-health-tab');
  await page.keyboard.press('Tab');
  assert.ok(await refresh.evaluate(el => el === document.activeElement && el.matches(':focus-visible')));
  assert.equal(await field('memory').textContent(), '18.8%');
  assert.equal(await panel.locator('section.card').count(),4);
  assert.equal(await field('system-memory').innerText(),'37.5%');
  assert.equal(await field('system-used').innerText(),'3 GiB');
  assert.equal(await field('system-available').innerText(),'5 GiB');
  assert.equal(await field('system-total').innerText(),'8 GiB');
  assert.match(await panel.innerText(),/may include other containers and system services/);
  assert.equal(await field('memory-limit').textContent(), '384 MiB Used · 2 GiB Limit');
  assert.equal(await field('filesystem').textContent(), '30%');
  assert.equal(await field('available').textContent(), '65 B');
  await panel.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
  const position = await refresh.boundingBox();
  const initial = await updated.textContent();
  reading.uptime += 5;
  reading.resources.cpuMicros += 500000;
  await page.clock.fastForward(4999);
  assert.equal(calls, 1);
  await page.clock.fastForward(1);
  await field('cpu').getByText('20%').waitFor();
  assert.equal(calls, 2);
  assert.deepEqual(await refresh.boundingBox(), position);
  assert.ok(await refresh.evaluate(el => el === document.activeElement));
  const successful = await updated.textContent();
  assert.notEqual(successful, initial);

  await page.setViewportSize({width:320, height:950});
  const narrowPosition = await refresh.boundingBox();
  const held = Promise.withResolvers();
  reply = () => held.promise;
  await Promise.all([page.waitForRequest('**' + path), page.keyboard.press('Enter')]);
  await page.keyboard.press('Enter');
  await page.clock.fastForward(5000);
  assert.equal(calls, 3, 'A slow manual refresh must not overlap another request');
  held.resolve({status:503, json:{error:'Unavailable'}});
  await updated.getByText(/Stale/).waitFor();
  assert.equal(await updated.textContent(), 'Stale · ' + successful);
  assert.equal(await field('system-memory').innerText(),'37.5%');
  assert.deepEqual(await refresh.boundingBox(), narrowPosition);
  assert.equal(await field('cpu').textContent(), '20%');
  reply = () => ({json:{...reading, resources:{cpuLimit:'max', allowedCpus:2, memoryLimit:'max', memoryUsed:0},
    storage:{}, interfaces:[]}});
  await page.keyboard.press('Enter');
  await field('memory-limit').getByText('0 B Used · No Limit Set').waitFor();
  assert.ok(await panel.locator('[data-system-missing]').isVisible());
  assert.ok(await panel.locator('[data-system-figures]').isHidden());
  assert.ok(await field('memory').isHidden());
  assert.equal(await field('cpu-limit').textContent(), 'CPU Limit: No Quota · Based on 2 CPUs');
  for (const key of ['memory','cpu','filesystem','name','state','ipv4']) assert.equal(await field(key).textContent(), 'Unavailable');
  assert.doesNotMatch(await updated.textContent(), /Stale/);

  const visibility = hidden => page.evaluate(hidden => {
    Object.defineProperty(document, 'hidden', {configurable:true, value:hidden});
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  const leaving = Promise.withResolvers();
  reply = () => leaving.promise;
  await Promise.all([page.waitForRequest('**' + path), page.keyboard.press('Enter')]);
  const aborted = page.waitForEvent('requestfailed', req => req.url().endsWith(path));
  await visibility(true);
  await aborted;
  leaving.resolve({json:reading});
  await page.clock.fastForward(15000);
  assert.equal(calls, 5);
  reply = () => ({json:reading});
  await visibility(false);
  await field('ipv4').getByText('192.0.2.2').waitFor();
  assert.equal(calls, 6);
  await page.locator('#server-health-tab').press('ArrowRight');
  await page.clock.fastForward(10000);
  assert.equal(calls, 6);
  await page.locator('#server-health-tab').press('Enter');
  await field('ipv4').getByText('192.0.2.2').waitFor();
  await page.evaluate(() => switchTab('dashboard'));
  await page.clock.fastForward(10000);
  assert.equal(calls, 7);

  await page.evaluate(() => switchTab('settings'));
  await field('ipv4').getByText('192.0.2.2').waitFor();
  const sample=async resources=>{
    reply=()=>({json:{...reading,resources}});
    await refresh.focus();
    const before=await updated.textContent();
    await page.clock.fastForward(5000);
    await updated.filter({hasNotText:before}).waitFor();
    assert.ok(await refresh.evaluate(e=>e===document.activeElement));
    assert.ok(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth));
  };
  await sample({systemMemoryTotal:1024,systemMemoryAvailable:1024});
  assert.equal(await field('system-memory').innerText(),'0%');
  assert.equal(await field('system-used').innerText(),'0 B');
  assert.ok(await field('memory-limit').isHidden());
  assert.doesNotMatch(await panel.innerText(),/Container Memory Usage/);
  await sample({systemMemoryTotal:1024,systemMemoryAvailable:0,memoryUsed:0,memoryLimit:512});
  assert.equal(await field('system-memory').innerText(),'100%');
  assert.equal(await field('memory').innerText(),'0%');
  for(const [resources,description] of [
    [{memoryUsed:0,memoryLimit:0},'0 B Used · Limit Unavailable'],
    [{memoryUsed:1024},'1 KiB Used · Limit Unavailable'],
    [{memoryLimit:'max'},'Usage Unavailable · No Limit Set'],
    [{memoryLimit:1024},'Usage Unavailable · 1 KiB Limit']
  ]){
    await sample(resources);
    assert.equal(await field('memory-limit').innerText(),description);
    assert.ok(await field('memory').isHidden());
    assert.ok(await field('memory-limit').locator('..').locator('.health-track').isHidden());
  }
  await sample({systemMemoryTotal:10,systemMemoryAvailable:11,memoryUsed:768,memoryLimit:512});
  assert.ok(await panel.locator('[data-system-missing]').isVisible());
  assert.equal(await field('memory').innerText(),'150%');
  assert.equal(await field('memory-limit').locator('..').locator('.health-track span').evaluate(e=>e.style.width),'100%');
  await sample({});
  assert.ok(await panel.locator('[data-system-missing]').isVisible());
  assert.ok(await field('memory-limit').isHidden());
  await page.unroute('**' + path);
  await context.clearCookies();
  await page.clock.fastForward(5000);
  await page.waitForURL('**/setup#session-ended');
  assert.equal(await panel.count(), 0);
}).catch(error => {console.error(error); process.exitCode = 1;});
