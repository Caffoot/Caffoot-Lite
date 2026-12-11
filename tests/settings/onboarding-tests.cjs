// Start with a genuine new database and exercise the one-time all-off choice.
const assert = require('node:assert/strict');
const {run, mfaCode} = require('../fixtures/browser-session.cjs');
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
  assert.equal(saved.onboarding.complete,true);
  assert.ok(Object.values(saved.onboarding.features).every(value=>value===false));
}
run(checkOnboarding,{fresh:true}).catch(error=>{console.error(error);process.exitCode=1;});
