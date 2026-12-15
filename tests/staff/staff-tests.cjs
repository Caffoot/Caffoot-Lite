// Check optional login fields, combined-save feedback and preserved Staff drafts.
const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');
const {layoutSuite,checkAlignedFields} = require('../fixtures/ui-layout.cjs');

async function checkStaff({page, context, address, python, tmp}) {
  const staffFixture = (required, rules) => ({
    root:'#staff-record-form.aligned-record-form',required,role:'administrator Staff editor',
    source:'interface/staff-directory.js:69-101; interface/styles/staff.css:63-113; interface/styles/components.css aligned-record label rule',
    rules:() => ({
      '#staff-form-first-name':{count:1},
      '#staff-form-surname':{count:1},
      '.staff-actions button[type="submit"]':{count:1,text:'Save Staff Member'},
      '.staff-actions [data-staff-action="staff-back"]':{count:1,text:'Cancel'},
      ...rules
    })
  });
  const visibleSelect = id => id + ', ' + id + '[data-caffoot-search="true"].caffoot-search-native + .caffoot-select-host > button.caffoot-search-trigger';
  const loginFields = ['#staff-form-username','#staff-form-initial-password','#staff-form-confirm-initial-password'];
  const layout = layoutSuite({
    conflict:staffFixture('[data-staff-action="staff-refresh"]',{
      '[data-staff-action="staff-refresh"]':{count:1,title:true,reachable:true},'#staff-form-job-title':{count:1}
    }),
    reconciliation:staffFixture('#staff-resolve-firstName',{
      '#staff-form-first-name':{count:0,present:0},'#staff-saved-firstName':{count:1},
      '#staff-resolve-firstName[aria-describedby~="staff-saved-firstName"]':{count:1},
      'label[for="staff-resolve-firstName"]':{count:1,title:true}
    }),
    // Staff Add was measured in the approved reference register. Do not freeze
    // its flexible workspace width or impose a 44px action target on Staff.
    'staff-add':staffFixture('.staff-fields',{
      '.staff-fields':{count:1,css:{rowGap:'17px',columnGap:'16px'}},
      '.staff-fields .record-form-field':{count:8,css:{rowGap:'7px'}},
      '.staff-fields .record-form-field > label':{count:8,css:{fontSize:'11px',fontWeight:'750',lineHeight:'16px'}},
      ...Object.fromEntries(['#staff-form-first-name','#staff-form-surname','#staff-form-email',
        '#staff-form-job-title','#staff-form-telephone','#staff-form-location',
        visibleSelect('#staff-form-department'),visibleSelect('#staff-form-employment-status')]
        .map(selector => [selector,{count:1,size:{height:42}}])),
      '#staff-login-fields':{count:0,present:1},
      ...Object.fromEntries(loginFields.map(selector=>[selector,{count:0,present:1}]))
    }),
    // Sibling states were source-mapped, not measured independently. Require
    // their real controls and shared containment/overlap checks first; precise
    // variant geometry remains for live reference verification.
    'staff-add-login':staffFixture('#staff-login-fields',{
      ...Object.fromEntries(loginFields.map(selector=>[selector,{count:1}]))
    }),
    'staff-add-password-error':staffFixture('#staff-field-error',{
      ...Object.fromEntries(loginFields.map(selector=>[selector,{count:1}])),
      '#staff-field-error':{count:1,contrast:true}
    }),
    'staff-edit-linked':staffFixture('.linked-account',{
      '#staff-form-job-title':{count:1},
      '#staff-login-fields':{count:0},
      ...Object.fromEntries(loginFields.map(selector=>[selector,{count:0}]))
    })
  });
  await page.evaluate(() => switchTab('staff'));
  await page.locator('[data-staff-action="staff-add"]').click();
  const form = page.locator('#staff-record-form');
  await form.waitFor();
  await layout.measure(page,'staff-add');
  assert.equal(await page.locator('#staff-form-telephone').inputValue(),'');
  await checkAlignedFields(page,[
    ['#staff-form-first-name','#staff-form-surname'],
    ['#staff-form-department','#staff-form-employment-status'],
    ['#staff-form-job-title','#staff-form-location'],
    ['#staff-form-email','#staff-form-telephone']
  ]);
  // Inspect the visible slider, not the transparent focused checkbox.
  async function checkLoginFocus(checked) {
    const viewport = page.viewportSize();
    const previousTheme = await page.evaluate(() => document.documentElement.classList.contains('dark') ? 'dark' : 'light');
    const toggle = page.locator('#staff-create-login');
    for (const [width,height] of [[1440,950],[390,844],[320,844]]) for (const theme of ['light','dark']) {
      await page.setViewportSize({width,height});
      await page.evaluate(theme => caffootSetTheme(theme),theme);
      await page.keyboard.press('Tab');
      await toggle.focus();
      const cue = await toggle.evaluate(input => {
        const style = getComputedStyle(input.nextElementSibling);
        return {active: document.activeElement === input && input.matches(':focus-visible'),
          checked: input.checked, color: style.outlineColor, width: style.outlineWidth,
          offset: style.outlineOffset, style: style.outlineStyle};
      });
      assert.deepEqual(cue, {active:true, checked, color:theme === 'dark' ? 'rgb(157, 201, 255)' : 'rgb(20, 43, 67)',
        width:'3px', offset:'3px', style:'solid'}, `Staff login keyboard focus ${width}px ${theme}`);
    }
    await page.setViewportSize(viewport);
    await page.evaluate(theme => caffootSetTheme(theme),previousTheme);
  }
  await checkLoginFocus(false);
  await page.locator('#staff-form-first-name').fill('Morgan');
  await page.getByRole('button', {name: 'Back To Staff Members', exact: true}).click();
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  await page.evaluate(() => {caffootSetTheme('dark');renderContent();switchTab('account');});
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  assert.equal(await page.locator('#staff-form-first-name').inputValue(), 'Morgan');
  await page.locator('#staff-form-surname').fill('Reed');
  assert.ok(await page.locator('#staff-login-fields').isHidden());
  await page.locator('#staff-create-login').check();
  await layout.measure(page,'staff-add-login');
  await checkLoginFocus(true);
  await page.locator('#staff-form-username').fill('morgan');
  await page.locator('#staff-form-initial-password').fill('Fictional staff password');
  await page.locator('#staff-form-confirm-initial-password').fill('Mismatch');
  await form.locator('button[type="submit"]').click();
  await form.locator('#staff-field-error').filter({hasText:'passwords do not match'}).waitFor();
  assert.equal(await page.locator('#staff-form-confirm-initial-password').getAttribute('aria-invalid'),'true');
  assert.ok(await page.locator('#staff-form-confirm-initial-password').evaluate(input=>input===document.activeElement));
  assert.equal(await page.locator('#staff-form-feedback').innerText(),'');
  assert.equal(await page.locator('#staff-form-first-name').inputValue(), 'Morgan');
  await layout.measure(page,'staff-add-password-error');
  await checkAlignedFields(page,[['#staff-form-initial-password','#staff-form-confirm-initial-password']],{
    wrapLabel:'label[for="staff-form-confirm-initial-password"]'
  });
  await page.locator('#staff-form-confirm-initial-password').fill('Fictional staff password');
  await page.locator('#staff-form-username').fill('  AdMiN  ');
  await form.locator('button[type="submit"]').click();
  const usernameError=page.locator('#staff-username-error');
  await usernameError.waitFor();
  assert.equal(await usernameError.innerText(),'This name is reserved. Please choose another.');
  assert.equal(await page.locator('#staff-form-first-name').inputValue(),'Morgan');
  assert.equal(await page.locator('#staff-form-initial-password').inputValue(),'');
  assert.equal(await page.locator('#staff-form-confirm-initial-password').inputValue(),'');
  assert.equal(await page.locator('#staff-form-username').getAttribute('aria-invalid'),'true');
  assert.ok(await page.locator('#staff-form-username').evaluate(input=>input===document.activeElement));
  // A server rejection uses the same correction path if client checking is bypassed.
  await page.locator('#staff-form-username').fill('morgan');
  assert.ok(await usernameError.isHidden());
  await page.locator('#staff-form-initial-password').fill('Fictional staff password');
  await page.locator('#staff-form-confirm-initial-password').fill('Fictional staff password');
  await page.route('**/api/staff-members', async route=>{
    if(route.request().method()!=='POST')return route.continue();
    const data=route.request().postDataJSON();data.login.username='system';
    await route.continue({postData:JSON.stringify(data)});
  });
  await form.locator('button[type="submit"]').click();
  await usernameError.waitFor();
  assert.equal(await usernameError.innerText(),'This name is reserved. Please choose another.');
  assert.equal(await page.locator('#staff-form-first-name').inputValue(),'Morgan');
  assert.equal(await page.locator('#staff-form-initial-password').inputValue(),'');
  await page.unroute('**/api/staff-members');
  await page.locator('#staff-form-username').fill('morgan');
  await page.locator('#staff-form-initial-password').fill('Fictional staff password');
  await page.locator('#staff-form-confirm-initial-password').fill('Fictional staff password');
  await form.locator('button[type="submit"]').click();
  await page.getByRole('heading', {name: 'Morgan Reed', exact: true}).waitFor();
  const response = await context.request.get(address + '/api/staff-members?query=Morgan');
  assert.equal(response.status(), 200, await response.text());
  const saved = (await response.json()).staffMembers.find(item => item.firstName === 'Morgan' && item.lastName === 'Reed');
  assert.ok(saved?.accountId);
  // Use the same upload validation, with a fictional profile image in the disposable fixture.
  python(`import sqlite3,sys,base64
from backend.profiles import save_profile_photo
with sqlite3.connect(sys.argv[1]) as db:
    save_profile_photo(db,int(sys.argv[2]),'image/png',base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAMAAAADCAIAAADZSiLoAAAAF0lEQVR4nGOUbKpgYGBgYGBgYoABBAsAHi0BGYjmHPwAAAAASUVORK5CYII='))
`, [require('node:path').join(tmp,'inventory.sqlite3'),String(saved.accountId)]);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>switchTab('staff'));
  const staffRow=page.locator('[data-staff-id="'+saved.id+'"]');
  await staffRow.locator('img[data-context-profile-photo].loaded').waitFor();
  assert.equal(await staffRow.locator('img').getAttribute('alt'),'');
  assert.match(await staffRow.innerText(),/Morgan Reed/);
  for(const theme of ['light','dark']){
    await page.evaluate(theme=>caffootSetTheme(theme),theme);
    for(const width of [1440,390]){
      await page.setViewportSize({width,height:950});
      await staffRow.locator('img.loaded').waitFor();
      const avatar=staffRow.locator('.context-profile-avatar');
      assert.deepEqual(await avatar.evaluate(el=>[getComputedStyle(el).width,getComputedStyle(el).height]),['37px','37px']);
      const size=await avatar.boundingBox();
      // Browser transforms can introduce tiny fractional differences in rendered bounds.
      assert.ok(Math.abs(size.width-37)<0.1 && Math.abs(size.height-37)<0.1,JSON.stringify(size));
      // Check long and missing-name labels in the real cell without saving invented Staff data.
      const nameFits=await staffRow.locator('.directory-record-name').evaluate(el=>{
        const original=el.textContent;
        try{
          return ['Fictional Long Staff Member Name','Name Not Recorded'].every(name=>{
            el.textContent=name;
            return el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1&&
              el.getBoundingClientRect().right<=el.closest('.who').getBoundingClientRect().right+1;
          });
        }finally{el.textContent=original;}
      });
      assert.ok(nameFits,'Staff name clipped in '+theme+' at '+width);
    }
  }
  await page.setViewportSize({width:1440,height:950});
  await staffRow.getByRole('button',{name:'View Details'}).click();
  await page.locator('[data-staff-action="staff-edit"]').click();
  await form.waitFor();
  await layout.measure(page,'staff-edit-linked');
  await page.locator('#staff-form-job-title').fill('Unsaved engineer');
  // A genuine concurrent change must keep the unsaved form and offer an explicit refresh.
  const session = await (await context.request.get(address + '/api/session')).json();
  const staffPath = address + '/api/staff-members/' + saved.id;
  const updated = await context.request.post(staffPath, {
    headers: {Origin: address, 'X-CSRF-Token': session.csrf_token},
    data: {revision: saved.revision, jobTitle: 'Current engineer'}});
  assert.equal(updated.status(), 200, await updated.text());
  const conflict = page.waitForResponse(r => r.url() === staffPath && r.request().method() === 'POST');
  await page.locator('#staff-record-form button[type="submit"]').click();
  assert.equal((await conflict).status(), 409);
  const refresh = page.locator('[data-staff-action="staff-refresh"]');
  await refresh.waitFor();
  await layout.measure(page,'conflict');
  assert.equal(await page.locator('#staff-form-job-title').inputValue(), 'Unsaved engineer');
  page.once('dialog', dialog => dialog.dismiss());
  await refresh.click();
  assert.equal(await page.locator('#staff-form-job-title').inputValue(), 'Unsaved engineer');
  page.once('dialog', dialog => dialog.accept());
  await refresh.click();
  await page.waitForFunction(() => document.querySelector('#staff-form-job-title')?.value === 'Current engineer');
  await page.locator('#staff-record-form button[type="submit"]').click();
  await page.getByRole('heading', {name: 'Morgan Reed', exact: true}).waitFor();
  // Employment changes require confirmation; reactivation never silently enables the linked login.
  const status = page.locator('[data-staff-action="staff-status"]');
  page.once('dialog', dialog => dialog.dismiss());
  await status.click();
  assert.equal(await status.innerText(), 'Mark As Left Company');
  page.once('dialog', async dialog => {
    assert.match(dialog.message(), /Equipment, tickets and history are retained/);
    await dialog.accept();
  });
  await status.click();
  await page.getByRole('button', {name: 'Reactivate', exact: true}).waitFor();
  page.once('dialog', async dialog => {
    assert.match(dialog.message(), /login stays disabled/);
    await dialog.accept();
  });
  await status.click();
  await page.getByRole('button', {name: 'Mark As Left Company', exact: true}).waitFor();
  const users = await (await context.request.get(address + '/api/users')).json();
  assert.equal(users.users.find(user => user.id === saved.accountId).active, false);
  // Model an existing disagreement between the Staff record and linked account.
  python(`import sqlite3,sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("UPDATE account_profiles SET first_name=? WHERE account_id=?", ('Morg', int(sys.argv[2])))
`, [require('node:path').join(tmp, 'inventory.sqlite3'), String(saved.accountId)]);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('staff'));
  const former=page.locator('[data-staff-id="'+saved.id+'"]');
  await former.waitFor();
  assert.equal(await former.locator('img[data-context-profile-photo]').count(),0);
  assert.equal(await former.locator('.context-profile-avatar').innerText(),'M');
  assert.equal((await context.request.get(address+'/api/staff-members/'+saved.id+'/photo')).status(),404);
  await page.locator('[data-staff-action="staff-details"][data-id="' + saved.id + '"]').click();
  const heading = page.locator("#main-content .section-heading");
  await heading.waitFor({state:'visible'});
  assert.deepEqual(await heading.evaluate(el => [getComputedStyle(el.querySelector('h2')).fontSize, getComputedStyle(el.querySelector('p')).fontSize, getComputedStyle(el).gap, getComputedStyle(el).marginBottom]), ['18px', '13px', '12px', '15px']);
  await page.getByRole('button', {name: 'Edit Staff Member', exact: true}).click();
  const resolution = page.locator('#staff-resolve-firstName');
  await resolution.waitFor();
  assert.match(await page.locator('#staff-saved-firstName').innerText(), /Staff: Morgan\s+Account: Morg/);
  assert.equal(await resolution.inputValue(), '');
  await resolution.selectOption('account');
  await layout.measure(page,'reconciliation');
  page.once('dialog', dialog => dialog.dismiss());
  await form.locator('[type="submit"]').click();
  assert.equal(await resolution.inputValue(), 'account');
  page.once('dialog', dialog => dialog.accept());
  await form.locator('[type="submit"]').click();
  await page.getByRole('heading', {name: 'Morg Reed', exact: true}).waitFor();
  assert.equal((await (await context.request.get(staffPath)).json()).staffMember.firstName, 'Morg');
  layout.finish();
}

if (require.main === module) run(checkStaff).catch(error => {console.error(error); process.exitCode = 1;});
