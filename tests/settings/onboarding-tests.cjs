// Start with a genuine new database and exercise the one-time all-off choice.
const assert = require('node:assert/strict');
const {run, mfaCode} = require('../fixtures/browser-session.cjs');
const {layoutSuite}=require('../fixtures/ui-layout.cjs');
async function checkOnboarding({page, address, context}) {
  await page.goto(address + '/setup');
  await page.locator('#get-started').click();
  await page.locator('#username').fill('setup-owner');
  for (const id of ['password','confirm-password']) await page.locator('#'+id).fill('Fictional setup password!');
  await page.locator('#submit').click();
  await page.locator('#enrolment details.key > summary').click();
  await page.locator('#secret').filter({hasText: /[A-Z2-7]{32}/}).waitFor();
  const secret = await page.locator('#secret').innerText();
  await page.locator('#code').fill(mfaCode(secret));
  await page.locator('#submit').click();
  await page.locator('#setup-complete').waitFor();
  await page.locator('#setup-continue-sign-in').click();
  await page.locator('#username').fill('setup-owner');
  await page.locator('#password').fill('Fictional setup password!');
  await page.locator('#submit').click();
  await page.locator('#code-field').waitFor();
  await page.locator('#code').fill(mfaCode(secret));
  await page.waitForURL('**/inventory');
  await page.locator('#app[aria-busy="false"]').waitFor();
  const form = page.locator('#onboarding-form');
  await form.waitFor();
  assert.equal(await form.locator('input[type="checkbox"]').count(), 6);
  assert.equal(await form.locator('input:checked').count(), 0);
  const choices=(count,error=false)=>({
    root:'#onboarding-form',required:'button[type="submit"]:enabled',role:'first administrator',
    source:'interface/screens/dashboard.html onboarding',rules:()=>({
      'label.db-slimrow':{count:6,reachable:true},
      'label.db-slimrow strong':{count:6,title:true,next:'.db-muted',minGap:3.5},
      'input.switch[role="switch"]':{count:6,min:{width:36.5,height:20.5},reachable:true},
      'input:checked':{count},'[role="status"]:not(:empty)':{count:Number(error)},
      'button[type="submit"]':{text:'Save & Continue'},'[data-onboarding-reload]':{text:'Reload Saved Choices'}
    })
  });
  const layout=layoutSuite({off:choices(0),mixed:choices(1),all:choices(6),rejected:choices(0,true),'draft-rejected':choices(2,true)});
  await layout.measure(page,'off');
  await form.locator('[name="devices"]').check();
  await layout.measure(page,'mixed');
  for (const control of await form.locator('input.switch').all()) await control.check();
  await layout.measure(page,'all');
  await form.locator('[data-onboarding-reload]').click();
  await page.waitForFunction(()=>document.querySelectorAll('#onboarding-form input:not(:checked)').length===6);
  const endpoint='**/api/settings/onboarding';
  await page.route(endpoint,route=>route.request().method()==='GET'?route.abort('failed'):route.continue());
  const reloadChoices=form.locator('[data-onboarding-reload]');
  for(const width of [1440,390,320])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:950});await page.evaluate(theme=>caffootSetTheme(theme),theme);
    await reloadChoices.focus();await reloadChoices.press('Enter');
    await form.getByText('Unable to load feature choices. Reload the feature choices to try again.',{exact:true}).waitFor();
    await page.waitForFunction(()=>!document.querySelector('[data-onboarding-reload]').dataset.loading);
    assert.ok(await reloadChoices.evaluate(el=>el===document.activeElement&&el.matches(':focus-visible')));
  }
  await page.unroute(endpoint);
  await reloadChoices.focus();await reloadChoices.press('Enter');
  await page.waitForFunction(()=>document.querySelector('#onboarding-form [role="status"]')?.textContent===''&&document.activeElement.matches('#onboarding-form input.switch'));
  // A later choice belongs to the user, not to an earlier held recovery read.
  let release,started,done;
  const held=new Promise(r=>release=r),seen=new Promise(r=>started=r),finished=new Promise(r=>done=r);
  const delay=async route=>{const response=await route.fetch();started();await held;await route.fulfill({response});done();};
  await page.route(endpoint,delay);
  await reloadChoices.focus();await reloadChoices.press('Enter');await seen;
  await form.locator('[name="suppliers"]').check();
  release();await finished;
  await page.waitForFunction(()=>!document.querySelector('[data-onboarding-reload]').dataset.loading);
  assert.ok(await form.locator('[name="suppliers"]').isChecked());
  assert.ok(await form.locator('[name="suppliers"]').evaluate(el=>el===document.activeElement));
  await page.unroute(endpoint,delay);
  let releaseAway,startedAway,doneAway;
  const holdAway=new Promise(r=>releaseAway=r),seenAway=new Promise(r=>startedAway=r),finishedAway=new Promise(r=>doneAway=r);
  const away=async route=>{const response=await route.fetch();startedAway();await holdAway;await route.fulfill({response});doneAway();};
  await page.route(endpoint,away);
  await reloadChoices.focus();await reloadChoices.press('Enter');await seenAway;
  await page.evaluate(()=>switchTab('staff'));
  const staff=page.locator('#staff-directory-search');await staff.focus();
  await page.evaluate(()=>{window.onboardingNewView=document.querySelector('#main-content').firstElementChild;});
  releaseAway();await finishedAway;await page.waitForTimeout(250);
  assert.ok(await staff.evaluate(el=>el===document.activeElement));
  assert.ok(await page.evaluate(()=>window.onboardingNewView===document.querySelector('#main-content').firstElementChild));
  await page.unroute(endpoint,away);
  await page.evaluate(()=>switchTab('dashboard'));await form.waitFor();
  await reloadChoices.focus();await reloadChoices.press('Enter');
  await page.waitForFunction(()=>document.activeElement.matches('#onboarding-form input.switch'));
  assert.equal(await form.locator('input:checked').count(),0);
  console.log('Onboarding reload: six failed-read focus settings, successful recovery, newer choice and navigation preserved.');

  await page.route(endpoint,route=>route.request().method()==='POST'
    ?route.fulfill({status:409,json:{error:'Fictional stale selection'}}):route.continue());
  await form.locator('[type="submit"]').click();
  await form.getByText('Fictional stale selection',{exact:true}).waitFor();
  await layout.measure(page,'rejected');
  await page.unroute(endpoint);
  await form.locator('[name="devices"]').check();
  await form.locator('[name="suppliers"]').check();
  await page.route(endpoint,route=>route.request().method()==='POST'
    ?route.fulfill({status:503,json:{error:'Fictional onboarding save failure'}}):route.continue());
  await form.locator('[type="submit"]').click();
  await form.getByText('Fictional onboarding save failure',{exact:true}).waitFor();
  assert.deepEqual(await form.locator('input:checked').evaluateAll(inputs=>inputs.map(input=>input.name)),['devices','suppliers']);
  const pending=await (await context.request.get(address+'/api/settings/onboarding')).json();
  assert.equal(pending.onboarding.complete,false);
  assert.ok(Object.values(pending.onboarding.features).every(value=>value===false));
  await layout.measure(page,'draft-rejected');
  await page.unroute(endpoint);
  await form.locator('[data-onboarding-reload]').click();
  await page.waitForFunction(()=>document.querySelectorAll('#onboarding-form input:not(:checked)').length===6);
  for (const theme of ['light','dark']) for (const width of [1440,390]) {
    await page.setViewportSize({width,height:900});
    await page.evaluate(theme=>document.documentElement.classList.toggle('dark',theme==='dark'),theme);
    assert.ok(await form.evaluate(node=>node.scrollWidth<=node.clientWidth));
    for (const row of await form.locator('label.db-slimrow').all()) {
      const layout = await row.evaluate(node=>{
        const title=node.querySelector('strong').getBoundingClientRect();
        const description=node.querySelector('.db-muted').getBoundingClientRect();
        const control=node.querySelector('.switch').getBoundingClientRect();
        return {gap:description.top-title.bottom, width:control.width, height:control.height,
          textRight:Math.max(title.right,description.right), controlLeft:control.left};
      });
      assert.ok(layout.gap>=3.5, 'Onboarding description must be separated from its heading');
      assert.ok(layout.width>=36.5 && layout.height>=20.5, 'Onboarding switch must retain its normal track size');
      assert.ok(layout.textRight<=layout.controlLeft, 'Onboarding text must not overlap the switch');
    }
    await form.locator('[name="devices"]').focus();
    assert.ok(await form.locator('[name="devices"]').evaluate(node=>node===document.activeElement));
  }
  await form.getByRole('button',{name:'Save & Continue',exact:true}).click();
  await page.getByRole('heading',{name:'Your Workspace',exact:true}).waitFor();
  assert.equal(await page.locator('.db-metric').count(),0);
  await page.reload();
  await page.getByRole('heading',{name:'Your Workspace',exact:true}).waitFor();
  assert.equal(await page.locator('#onboarding-form').count(),0);
  const session = await (await context.request.get(address+'/api/session')).json();
  assert.equal(session.onboarding_pending,false);
  const saved = await (await context.request.get(address+'/api/settings/onboarding')).json();
  layout.finish();
  assert.equal(saved.onboarding.complete,true);
  assert.ok(Object.values(saved.onboarding.features).every(value=>value===false));
}
run(checkOnboarding,{fresh:true}).catch(error=>{console.error(error);process.exitCode=1;});
