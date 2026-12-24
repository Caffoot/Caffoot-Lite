// Check optional login fields, combined-save feedback and preserved Staff drafts.
const assert = require('node:assert/strict');
const {checkValidationAppearance,checkControlAppearance}=require('../fixtures/ui-layout.cjs');
const {observePendingValidation, run} = require('../fixtures/browser-session.cjs');
const {layoutSuite,checkAlignedFields} = require('../fixtures/ui-layout.cjs');

async function checkStaff({page, context, address, python, tmp, browser, credentials, mfaCode}) {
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
  await page.locator('#staff-form-first-name').fill('A'.repeat(101));
  await form.locator('button[type="submit"]').click();
  await form.getByText('First Name must contain only printable characters and no more than 100 characters.',{exact:true}).waitFor();
  await form.locator('#staff-form-first-name:focus[aria-invalid="true"][aria-describedby="staff-field-error"]').waitFor();
  await checkValidationAppearance(page,form.locator('#staff-form-first-name'),form.locator('#staff-field-error'),
    {light:'rgb(165, 38, 38)',name:'staff-first-name'});
  const repeatedError=page.waitForResponse(r=>r.url()===address+'/api/staff-members'&&r.request().method()==='POST');
  await observePendingValidation(page,address+'/api/staff-members',()=>form.locator('[type="submit"]').click(),form.locator('#staff-field-error'));
  assert.equal((await repeatedError).status(),400);
  await form.locator('#staff-field-error').waitFor();
  await page.locator('#staff-form-first-name').fill('Morgan');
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
  await checkValidationAppearance(page,page.locator('#staff-form-confirm-initial-password'),form.locator('#staff-field-error'),
    {light:'rgb(165, 38, 38)',name:'staff-password-confirmation'});
  await layout.measure(page,'staff-add-password-error');
  await checkAlignedFields(page,[['#staff-form-initial-password','#staff-form-confirm-initial-password']],{
    wrapLabel:'label[for="staff-form-confirm-initial-password"]'
  });
  await page.locator('#staff-form-confirm-initial-password').fill('Still different');
  assert.ok(await form.locator('#staff-field-error').isVisible());
  await page.locator('#staff-form-confirm-initial-password').fill('Fictional staff password');
  assert.equal(await form.locator('#staff-field-error').count(),0);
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
  await checkValidationAppearance(page,page.locator('#staff-form-username'),usernameError,
    {light:'rgb(165, 38, 38)',name:'staff-reserved-username'});
  await page.locator('#staff-form-username').fill('admin');
  assert.ok(await usernameError.isVisible());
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
  let releaseEdit,seenEdit,doneEdit;
  const heldEdit=new Promise(r=>releaseEdit=r),startedEdit=new Promise(r=>seenEdit=r),finishedEdit=new Promise(r=>doneEdit=r);
  const delayedEdit=async route=>{if(route.request().method()!=='GET')return route.continue();seenEdit();await heldEdit;await route.continue();doneEdit();};
  await page.route(staffPath,delayedEdit);
  page.once('dialog',dialog=>dialog.accept());
  await refresh.click();await startedEdit;
  const job=page.locator('#staff-form-job-title');
  await job.fill('Fictional newer unsaved edit');
  releaseEdit();await finishedEdit;await page.waitForFunction(()=>!document.querySelector('[data-staff-action="staff-refresh"]').disabled);
  assert.equal(await job.inputValue(),'Fictional newer unsaved edit');
  assert.ok(await job.evaluate(el=>el===document.activeElement));
  await page.unroute(staffPath,delayedEdit);
  page.once('dialog', dialog => dialog.accept());
  await refresh.click();
  await page.waitForFunction(() => document.querySelector('#staff-form-job-title')?.value === 'Current engineer');
  await page.locator('#staff-record-form button[type="submit"]').click();
  await page.getByRole('heading', {name: 'Morgan Reed', exact: true}).waitFor();
  // Employment changes require confirmation; reactivation never silently enables the linked login.
  const status = page.locator('.staff-live [data-staff-action="staff-status"]');
  async function checkStaleStatus(scope,expected,late=false){
    const staffBefore=(await (await context.request.get(staffPath)).json()).staffMember;
    const changed=await context.request.post(staffPath,{headers:{Origin:address,'X-CSRF-Token':session.csrf_token},
      data:{revision:staffBefore.revision,jobTitle:staffBefore.jobTitle==='Current engineer'?'Fictional current role':'Current engineer'}});
    assert.equal(changed.status(),200,await changed.text());
    const action=scope.locator('[data-staff-action="staff-status"]');
    assert.equal(await action.innerText(),expected);
    const reject=async()=>{
      page.once('dialog',dialog=>dialog.accept());
      const response=page.waitForResponse(r=>r.url()===staffPath&&r.request().method()==='POST');
      await action.click();assert.equal((await response).status(),409);
      await scope.locator('[data-staff-action="staff-refresh"]').waitFor();
    };
    await reject();
    const retry=scope.locator('[data-staff-action="staff-refresh"]');
    if(late){
      let release,seen,done;const held=new Promise(r=>release=r),started=new Promise(r=>seen=r),finished=new Promise(r=>done=r);
      const handler=async route=>{if(route.request().method()!=='GET')return route.continue();seen();await held;await route.continue();done();};
      await page.route(staffPath,handler);
      await retry.focus();await retry.press('Enter');await started;
      await page.evaluate(()=>switchTab('dashboard'));
      const newer=page.locator('#dashboard-tab-overview');await newer.focus();
      await page.evaluate(()=>{window.staffNewView=document.querySelector('#main-content').firstElementChild;});
      release();await finished;await page.waitForTimeout(300);
      assert.ok(await newer.evaluate(el=>el===document.activeElement));
      assert.ok(await page.evaluate(()=>window.staffNewView===document.querySelector('#main-content').firstElementChild));
      await page.unroute(staffPath,handler);
      await page.evaluate(()=>switchTab('staff'));await action.waitFor();await reject();
    }
    await retry.focus();await retry.press('Enter');
    await page.waitForFunction(()=>document.activeElement.matches('[data-staff-action="staff-status"]'));
    assert.equal(await action.innerText(),expected);assert.equal(await retry.count(),0);
    const retained=(await (await context.request.get(staffPath)).json()).staffMember;
    assert.equal(retained.active,staffBefore.active);
    console.log('Stale '+expected+' refresh restores status control, without a new status write.');
  }
  await page.setViewportSize({width:1440,height:950});await page.evaluate(()=>caffootSetTheme('light'));
  await checkStaleStatus(page.locator('.staff-live'),'Mark As Left Company',true);
  page.once('dialog', dialog => dialog.dismiss());
  await status.click();
  assert.equal(await status.innerText(), 'Mark As Left Company');
  page.once('dialog', async dialog => {
    assert.match(dialog.message(), /Equipment, tickets and history are retained/);
    await dialog.accept();
  });
  await status.click();
  await page.getByRole('button', {name: 'Reactivate', exact: true}).waitFor();
  await page.setViewportSize({width:320,height:844});await page.evaluate(()=>caffootSetTheme('dark'));
  await checkStaleStatus(page.locator('.staff-live'),'Reactivate');
  await page.setViewportSize({width:1440,height:950});await page.evaluate(()=>caffootSetTheme('light'));
  page.once('dialog', async dialog => {
    assert.match(dialog.message(), /login stays disabled/);
    await dialog.accept();
  });
  await status.click();
  await page.getByRole('button', {name: 'Mark As Left Company', exact: true}).waitFor();
  await page.locator('[data-staff-action="manage-login"]').click();
  const account=page.locator('[data-staff-account-modal]');
  const personal=account.locator('#user-editor-profile-form [name="displayName"]');
  await personal.fill('Fictional unsaved account name');
  await account.locator('[data-account-tab="controls"]').click();
  await checkStaleStatus(account,'Mark As Left Company');
  await account.locator('[data-account-tab="personal"]').click();
  assert.equal(await personal.inputValue(),'Fictional unsaved account name');
  await account.locator('[data-action="users-close-editor"]').click();
  await page.locator('[data-action="users-discard-editor"]').click();
  await account.waitFor({state:'detached'});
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
  // Restricted Staff editors must see the saved employment status after a theme redraw.
  python('import sqlite3,sys; from backend.accounts import hash_password; db=sqlite3.connect(sys.argv[1]); editor=db.execute("INSERT INTO accounts(username,password_hash,mfa_secret,mfa_confirmed) VALUES(?,?,?,1) RETURNING id", ("directory.editor",hash_password("Fictional editor password"),sys.argv[2])).fetchone()[0]; db.execute("INSERT INTO account_permission_overrides VALUES(?, ?, ?)",(editor,"Staff Members","edit")); db.commit()', [require('node:path').join(tmp,'inventory.sqlite3'),credentials.secret]);
  const restricted=await browser.newContext({ignoreHTTPSErrors:true});
  try{
    const signedIn=await restricted.request.post(address+'/api/login',{headers:{Origin:address},data:{
      username:'directory.editor',password:'Fictional editor password',mfa_code:mfaCode(credentials.secret)}});
    assert.equal(signedIn.status(),200,await signedIn.text());
    const restrictedPage=await restricted.newPage();
    await restrictedPage.goto(address+'/inventory');
    await restrictedPage.locator('#app[aria-busy="false"]').waitFor();
    await restrictedPage.evaluate(()=>switchTab('staff'));
    await restrictedPage.locator('[data-staff-action="staff-details"][data-id="'+saved.id+'"]').click();
    await restrictedPage.getByRole('button',{name:'Edit Staff Member',exact:true}).click();
    const employment=restrictedPage.locator('#staff-form-employment-status');
    assert.ok(await employment.isDisabled());
    assert.equal(await employment.inputValue(),'true');
    await restrictedPage.locator('#staff-form-job-title').fill('Unsaved restricted edit');
    await restrictedPage.evaluate(()=>caffootSetTheme('dark'));
    assert.ok(await employment.isDisabled());
    assert.equal(await employment.inputValue(),'true');
    assert.equal(await restrictedPage.locator('#staff-form-job-title').inputValue(),'Unsaved restricted edit');
    assert.equal((await (await restricted.request.get(staffPath)).json()).staffMember.active,true);
  }finally{await restricted.close();}
  layout.finish();
}

async function checkStaffRedrawValidation({page,context,address}){
  await page.evaluate(()=>switchTab('staff'));
  await page.locator('[data-staff-action="staff-add"]').click();
  const form=page.locator('#staff-record-form');
  await form.locator('[type="submit"]').click();
  for(const name of ['firstName','lastName'])assert.equal(await form.locator('[name="'+name+'"]').getAttribute('aria-invalid'),'true');
  assert.equal(await form.evaluate(el=>document.activeElement.name),'firstName');
  await page.evaluate(()=>caffootSetTheme('dark'));
  for(const name of ['firstName','lastName'])assert.equal(await form.locator('[name="'+name+'"]').getAttribute('aria-invalid'),'true');
  assert.equal(await form.locator('[data-staff-error-field]').count(),2);
  await page.evaluate(()=>caffootSetTheme('light'));
  await form.locator('[name="firstName"]').fill('   ');assert.equal(await form.locator('[name="firstName"]').getAttribute('aria-invalid'),'true');
  await form.locator('[name="firstName"]').fill('Fictional');assert.equal(await form.locator('[name="firstName"]').getAttribute('aria-invalid'),null);
  assert.equal(await form.locator('[name="lastName"]').getAttribute('aria-invalid'),'true');
  await form.locator('[name="firstName"]').fill('F'.repeat(101));
  await form.locator('[name="lastName"]').fill('Fictional Reviewer');
  const rejected=page.waitForResponse(r=>r.url()===address+'/api/staff-members'&&r.request().method()==='POST');
  await form.locator('[type="submit"]').click();assert.equal((await rejected).status(),400);
  const redraw=async()=>{
    const previous=await form.elementHandle();
    await page.locator('#sidebar [data-tab="staff"]').click();
    await page.getByRole('button',{name:'Keep Editing',exact:true}).click();
    await form.waitFor();
    assert.equal(await previous.evaluate(node=>node.isConnected),false,'Normal Keep Editing reconstructs the form');
    await previous.dispose();
  };
  await redraw();
  assert.equal(await form.locator('[name="firstName"]').inputValue(),'F'.repeat(101));
  await checkValidationAppearance(page,form.locator('[name="firstName"]'),form.locator('#staff-field-error'),
    {light:'rgb(165, 38, 38)',name:'staff-first-name-redrawn',capture:false,checkTextContrast:true});
  await form.locator('[name="jobTitle"]').fill('Retained non-sensitive draft');
  assert.ok(await form.locator('#staff-field-error').isVisible());
  await form.locator('[name="firstName"]').fill('Fictional');
  await form.locator('#staff-create-login').check();
  await form.locator('[name="username"]').fill('redraw-reviewer');
  await form.locator('[name="password"]').fill('Fictional draft password');
  await form.locator('[name="confirmPassword"]').fill('Fictional mismatch');
  await form.locator('[type="submit"]').click();
  await form.locator('#staff-field-error').filter({hasText:'passwords do not match'}).waitFor();
  await redraw();
  assert.equal(await form.locator('[name="jobTitle"]').inputValue(),'Retained non-sensitive draft');
  assert.equal(await form.locator('[name="username"]').inputValue(),'redraw-reviewer');
  assert.ok(await form.locator('#staff-create-login').isChecked());
  for(const name of ['password','confirmPassword']){
    assert.equal(await form.locator('[name="'+name+'"]').inputValue(),'');
    assert.equal(await form.locator('[name="'+name+'"]').getAttribute('value'),'');
  }
  assert.equal(await form.evaluate(node=>node.outerHTML.includes('Fictional draft password')||node.outerHTML.includes('Fictional mismatch')),false,'Redrawn markup contains no entered secret');
  await checkValidationAppearance(page,form.locator('[name="confirmPassword"]'),form.locator('#staff-field-error'),
    {light:'rgb(165, 38, 38)',name:'staff-password-redrawn',capture:false,checkTextContrast:true});
  await checkControlAppearance(page,{invalid:form.locator('[name="confirmPassword"]'),ordinary:form.locator('[name="jobTitle"]'),selected:form.locator('[name="departmentId"]'),save:form.locator('[type="submit"]')},'staff-redrawn-control-states');
  await form.locator('[name="password"]').fill('Fictional corrected password');
  assert.ok(await form.locator('#staff-field-error').isVisible());
  await form.locator('[name="confirmPassword"]').fill('Fictional corrected password');
  assert.equal(await form.locator('#staff-field-error').count(),0);
  assert.equal(await form.locator('[name="confirmPassword"]').getAttribute('aria-invalid'),null);
  assert.equal(await form.locator('[name="confirmPassword"]').getAttribute('data-validation-invalid'),null);
  assert.equal(await form.locator('[name="confirmPassword"]').getAttribute('aria-describedby'),null);
  const records=await(await context.request.get(address+'/api/staff-members')).json();
  assert.ok(!records.staffMembers.some(item=>item.firstName==='Fictional'&&item.lastName==='Fictional Reviewer'));
  const saved=page.waitForResponse(r=>r.url()===address+'/api/staff-members'&&r.request().method()==='POST');
  await form.locator('[type="submit"]').click();assert.equal((await saved).status(),200);
  await page.getByRole('heading',{name:'Staff Details',exact:true}).waitFor();
  const final=await(await context.request.get(address+'/api/staff-members')).json();
  const person=final.staffMembers.find(item=>item.firstName==='Fictional'&&item.lastName==='Fictional Reviewer');
  assert.ok(person?.accountId);assert.equal(person.username,'redraw-reviewer');
  console.log('Staff: normal sidebar/Keep Editing redraw retained shared validation and non-sensitive drafts without secret markup; correction cleared owned markers and an explicitly resubmitted login saved.');
}
if (require.main === module) run(checkStaff).then(()=>run(checkStaffRedrawValidation)).catch(error => {console.error(error); process.exitCode = 1;});
module.exports.checkStaffRedrawValidation=checkStaffRedrawValidation;
