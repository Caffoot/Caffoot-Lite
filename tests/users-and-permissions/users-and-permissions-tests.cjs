// Check native role choices and the separate preview/confirmation interface.
const assert = require('node:assert/strict');
const {run, checkResponsiveTabStrip, observePendingValidation} = require('../fixtures/browser-session.cjs');

// Open the linked Staff account through the existing directory controls.
const checkedAccountTransport=new WeakSet();
async function openStaffAccount(page,username,tab='personal') {
 await page.locator('#app[aria-busy="false"]').waitFor();
 const close=page.locator('[data-staff-account-modal] [data-action="users-close-editor"]').first();
 if(await close.isVisible())await close.click();
 const list=page.locator('.staff-directory-list');
 await page.evaluate(async()=>{
  switchTab('staff');
  await window.caffootStaffDirectory.refresh();
 });
 if(!await list.isVisible())await page.locator('[data-staff-action="staff-back"]').first().click();
 await list.waitFor();
 await page.locator('#staff-directory-search').fill(username);
 await page.locator('[data-staff-id]').filter({has:page.getByText('Username: '+username,{exact:true})})
  .getByRole('button',{name:'View Details'}).click();
 const button=page.getByRole('button',{name:'Manage Permissions'});
 if(!checkedAccountTransport.has(page)){
 // A rejected connection is not a Staff permission change or a browser parser error.
 await page.route('**/api/users',route=>route.request().method()==='GET'?route.abort('failed'):route.continue());
 await button.click();
 await page.getByText('Unable to load users. Reload the page to try again.',{exact:true}).waitFor();
 assert.equal(await page.locator('[data-staff-account-modal] [role="dialog"]').count(),0);
 await page.unroute('**/api/users');checkedAccountTransport.add(page);
 }
 await button.click();
 await page.locator('[data-staff-account-modal] [role="dialog"]').waitFor();
 await page.locator('[data-account-tab="'+tab+'"]').click();
 return button;
}

async function checkNativePermissions({page}) {
  await page.evaluate(() => switchTab('users'));
  assert.equal(await page.locator('#main-content .subnav, #sidebar .subnav').count(), 0);
  await page.locator('[data-action="select-users-section"][data-tab="roles"]').click();
  const heading = page.locator("#main-content .section-heading:has(h2:text-is('Manage Roles'))");
  await heading.waitFor({state:'visible'});
  assert.deepEqual(await heading.evaluate(el => [getComputedStyle(el.querySelector('h2')).fontSize, getComputedStyle(el.querySelector('p')).fontSize, getComputedStyle(el).gap, getComputedStyle(el).marginBottom]), ['18px', '13px', '12px', '15px']);
  assert.equal(await page.locator('#main-content .group-title').count(), 0);
  await page.locator('[data-role-command="create"]').click();
  const form = page.locator('#role-definition-form');
  await form.waitFor();
  await page.locator('button[form="role-definition-form"]').click();
  await form.locator('.account-form-feedback').waitFor();
  assert.ok(await page.locator('#role-name').evaluate(field=>field===document.activeElement&&field.getAttribute('aria-invalid')==='true'));
  assert.equal(await page.locator('#toast[data-notification-type="error"]:not(.opacity-0)').count(),0);
  await page.locator('#role-name').fill('Fictional Readers');
  assert.equal(await form.locator('.account-form-feedback').count(),0);
  await form.locator('select[name="Devices"]').selectOption('read');
  assert.equal(await form.locator('select[name="Devices"]').inputValue(), 'read');
  await page.keyboard.press('Escape');
  assert.equal(await form.count(), 0);
  assert.ok(await page.locator('[data-role-command="create"]').evaluate(button => button === document.activeElement));
}

const {layoutSuite, checkValidationAppearance}=require('../fixtures/ui-layout.cjs');
const action={count:1,reachable:true,title:true}, one={count:1};
function userLayouts() {
  const frame=(root,required,rules,source='interface/screens/users.html')=>({
    role:'administrator',source,root,required,rules:width=>typeof rules==='function'?rules(width):rules
  });
  const self=(root,required,rules)=>frame(root,required,rules,'interface/screens/my-account.html');
  const personal=extra=>self('#personal-details-form','#profile-username[readonly]',width=>({
    '.personal-field-grid':{css:width<=600?{rowGap:'10px',columnGap:'10px'}:{rowGap:'12px',columnGap:'14px'}},
    'label.personal-field':{count:4,title:true,direct:true,contrast:true},
    'label[for="account-photo-input"]':action,'[type="submit"]':action,...extra
  }));
  const role=(required,rules)=>({...frame('[data-role-layer]:not([inert]) [role="dialog"]',required,rules,
    'interface/application.js'),cap:1030});
  const account=(tab,extra)=>({...frame('[data-staff-account-modal] [role="dialog"]',
    '[data-account-tab="'+tab+'"][aria-selected="true"]',{
      '[data-account-tab]':{count:4,reachable:true},'[data-action="users-done-editor"]':action,
      ['#account-panel-'+tab]:one,...extra
    }),stable:'manage-account',cap:1030});
  const invalid={count:1,contrast:true};
  return layoutSuite({
    profile:personal({'#photo-remove':{count:0,present:1}}),
    reserved:personal({'[name="displayName"][aria-invalid="true"]:focus':one,'#personal-details-form-validation-error':invalid}),
    email:personal({'[name="email"][aria-invalid="true"]:focus':one,'#personal-details-form-validation-error':invalid}),
    password:self('.card:has(#my-account-password-change-form)','[name="confirmPassword"][aria-invalid="true"]',{
      '[type="password"]':{count:3},'button[form="my-account-password-change-form"]':action,'.account-form-feedback':invalid
    }),
    role:role('#role-name',{'select[name="Devices"]':one,'button[form="role-definition-form"]':action}),
    'role-rejected':role('#role-name[aria-invalid="true"]',{'#role-definition-form .account-form-feedback':invalid}),
    impact:role('[data-role-command="confirm"]',{'[data-role-command="confirm"]':action}),
    personal:account('personal',{'#user-display-name':one,'#user-email':one}),
    'personal-invalid':account('personal',{'#user-display-name:focus':one,'[data-profile-error]':invalid}),
    permissions:account('permissions',{'#user-display-name':{present:1,count:0}}),
    controls:account('controls',{'[data-user-editor-operation="active"]':action,'[data-user-editor-operation="admin"]:disabled':one}),
    roles:account('roles',{'[data-role-membership]':{reachable:true}}),
    pending:account('personal',{'[data-action="users-done-editor"]:disabled':one}),
    restricted:{...frame('.device-review-dialog','#device-details-tab-assigned',{
      '[data-action="edit-device-from-details"],[data-action="delete-device-from-details"],[data-action="duplicate-device-from-details"]':{count:0}
    },'interface/screens/devices.html'),role:'Devices read only',cap:1030}
  });
}

// Exercise cause-specific feedback against the actual HTTPS/SQLite application.
async function checkAccountValidationCorrections({page,context,address}) {
  await page.evaluate(()=>switchTab('account'));
  const profileForm=page.locator('#personal-details-form');
  const firstName=profileForm.locator('[name="firstName"]');
  const savedName=await firstName.inputValue();
  const controlCharacter='\u0007';
  await firstName.fill('Fictional'+controlCharacter+'name');
  assert.equal((await firstName.inputValue()).codePointAt('Fictional'.length),7);
  const invalidProfile=page.waitForResponse(r=>r.url()===address+'/api/account/profile'&&r.request().method()==='POST');
  await profileForm.locator('button[type="submit"]').click();
  assert.equal((await invalidProfile).status(),400);
  const profileFeedback=profileForm.locator('#personal-details-form-validation-error');
  await profileFeedback.waitFor();
  assert.equal(await profileFeedback.innerText(),'First Name must contain no more than 100 characters and no control characters.');
  assert.equal(await firstName.evaluate(field=>field===document.activeElement&&field.getAttribute('aria-invalid')==='true'&&field.getAttribute('aria-describedby').includes('personal-details-form-validation-error')),true);
  await checkValidationAppearance(page,firstName,profileFeedback,{light:'rgb(165, 38, 38)',name:'account-first-name-control-character',capture:false});
  await firstName.fill('Another\u0007name');
  assert.equal(await profileFeedback.isVisible(),true);
  assert.equal((await (await context.request.get(address+'/api/account/profile')).json()).firstName,savedName);
  const repeatedProfile=page.waitForResponse(r=>r.url()===address+'/api/account/profile'&&r.request().method()==='POST');
  await observePendingValidation(page,address+'/api/account/profile',()=>profileForm.locator('[type="submit"]').click(),profileFeedback);
  assert.equal((await repeatedProfile).status(),400);
  await profileFeedback.waitFor();
  // Show the genuine still-pending error after a printable edit, not a control glyph.
  await firstName.fill('Fictional Name');
  await checkValidationAppearance(page,firstName,profileFeedback,{light:'rgb(165, 38, 38)',name:'account-first-name-awaiting-revalidation'});
  const corrected=page.waitForResponse(r=>r.url()===address+'/api/account/profile'&&r.request().method()==='POST');
  await observePendingValidation(page,address+'/api/account/profile',()=>profileForm.locator('[type="submit"]').click(),profileFeedback);
  assert.equal((await corrected).status(),200);
  await profileFeedback.waitFor({state:'detached'});

  await page.getByRole('tab',{name:'Security',exact:true}).click();
  const passwordForm=page.locator('#my-account-password-change-form');
  const current=passwordForm.locator('[name="currentPassword"]');
  const next=passwordForm.locator('[name="newPassword"]');
  const confirmation=passwordForm.locator('[name="confirmPassword"]');
  const changePassword=page.locator('button[form="my-account-password-change-form"]');
  const passwordFeedback=passwordForm.locator('.account-form-feedback');
  let invalidWrites=0;
  const observeInvalid=request=>{if(request.url()===address+'/api/account/password'&&request.method()==='POST')invalidWrites++;};
  page.on('request',observeInvalid);
  await changePassword.click();
  assert.equal(await passwordFeedback.count(),3);
  assert.ok(await current.evaluate(field=>field===document.activeElement));
  for(const field of [current,next,confirmation])assert.equal(await field.getAttribute('aria-invalid'),'true');
  await current.fill('Fictional incorrect password');
  assert.equal(await passwordFeedback.count(),2);
  assert.equal(await current.getAttribute('aria-invalid'),null);
  assert.equal(await next.getAttribute('aria-invalid'),'true');
  assert.equal(await confirmation.getAttribute('aria-invalid'),'true');
  assert.equal(invalidWrites,0);page.off('request',observeInvalid);

  await next.fill('Fictional proposed password');
  await confirmation.fill('Fictional wrong confirmation');
  await changePassword.click();
  assert.equal(await passwordFeedback.innerText(),'The new passwords do not match.');
  await checkValidationAppearance(page,confirmation,passwordFeedback,{light:'rgb(165, 38, 38)',name:'account-password-confirmation'});
  await confirmation.fill('Fictional different confirmation');
  assert.equal(await passwordFeedback.isVisible(),true);
  await next.fill('Fictional different confirmation');
  assert.equal(await passwordFeedback.count(),0);
  const rejectedPassword=page.waitForResponse(r=>r.url()===address+'/api/account/password'&&r.request().method()==='POST');
  await changePassword.click();
  assert.equal((await rejectedPassword).status(),400);
  await passwordFeedback.waitFor();
  assert.equal(await passwordFeedback.innerText(),'Current password is incorrect');
  assert.equal(await current.evaluate(field=>field===document.activeElement),true);
  await checkValidationAppearance(page,current,passwordFeedback,{light:'rgb(165, 38, 38)',name:'account-current-password'});
  await current.fill('Fictional still incorrect password');
  assert.equal(await passwordFeedback.isVisible(),true);
  const repeatedPassword=page.waitForResponse(r=>r.url()===address+'/api/account/password'&&r.request().method()==='POST');
  await observePendingValidation(page,address+'/api/account/password',()=>changePassword.click(),passwordFeedback);
  assert.equal((await repeatedPassword).status(),400);

  await page.goto(address+'/inventory');
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>switchTab('users'));
  await page.locator('[data-action="select-users-section"][data-tab="roles"]').click();
  const roles=page.locator('.role-catalogue-row');
  await roles.first().waitFor();
  const roleCount=await roles.count();
  await page.locator('[data-role-command="create"]').click();
  const roleName=page.getByRole('textbox',{name:'Role Name',exact:true});
  await roleName.fill('staff member');
  const duplicateRole=page.waitForResponse(r=>r.url()===address+'/api/users/roles/preview'&&r.request().method()==='POST');
  await page.locator('button[form="role-definition-form"]').click();
  const response=await duplicateRole;
  const duplicateMessage='This role name is already in use. Choose a different Role Name.';
  assert.equal(response.status(),400);
  assert.equal((await response.json()).error,duplicateMessage);
  const roleFeedback=page.locator('#role-definition-form .account-form-feedback');
  await roleFeedback.waitFor();
  assert.equal(await roleFeedback.innerText(),duplicateMessage);
  assert.equal(await roleName.evaluate(field=>field===document.activeElement&&field.getAttribute('aria-invalid')==='true'),true);
  assert.equal(await page.locator('[data-role-command="confirm"]').count(),0);
  await checkValidationAppearance(page,roleName,roleFeedback,{light:'rgb(165, 38, 38)',name:'role-duplicate-name'});
  await roleName.fill('STAFF MEMBER');
  assert.equal(await roleFeedback.isVisible(),true);
  const repeatedRole=page.waitForResponse(r=>r.url()===address+'/api/users/roles/preview'&&r.request().method()==='POST');
  await observePendingValidation(page,address+'/api/users/roles/preview',()=>page.locator('button[form="role-definition-form"]').click(),roleFeedback);
  assert.equal((await repeatedRole).status(),400);
  await roleFeedback.waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await roles.count(),roleCount);
  const currentSession=await (await context.request.get(address+'/api/session')).json();
  const created=await context.request.post(address+'/api/staff-members',{
    headers:{Origin:address,'X-CSRF-Token':currentSession.csrf_token},
    data:{firstName:'Fictional',lastName:'Profile',login:{username:'fictional.profile',password:'Fictional test password'}}});
  assert.equal(created.status(),200,await created.text());
  await openStaffAccount(page,'fictional.profile','controls');
  await page.locator('[data-user-editor-operation="reset-password"]').click();
  const reset=page.locator('#staff-password-reset');
  await reset.waitFor();
  let resetWrites=0;
  const observeReset=request=>{if(request.url()===address+'/api/users/reset-password'&&request.method()==='POST')resetWrites++;};
  page.on('request',observeReset);
  await page.locator('button[form="staff-password-reset"]').click();
  assert.equal(await reset.locator('.account-form-feedback').count(),2);
  assert.equal(await reset.locator('[name="password"]').getAttribute('aria-invalid'),'true');
  assert.equal(await reset.locator('[name="confirmation"]').getAttribute('aria-invalid'),'true');
  assert.ok(await reset.locator('[name="password"]').evaluate(el=>el===document.activeElement));
  await reset.locator('[name="password"]').fill('Fictional unsaved replacement');
  assert.equal(await reset.locator('.account-form-feedback').count(),1);
  assert.equal(await reset.locator('[name="confirmation"]').getAttribute('aria-invalid'),'true');
  assert.equal(resetWrites,0);
  await page.keyboard.press('Escape');await reset.waitFor({state:'detached'});page.off('request',observeReset);
  await page.locator('[data-account-tab="personal"]').click();
  const administrator=page.locator('#user-editor-profile-form');
  const administratorName=administrator.locator('[name="firstName"]');
  const adminFeedback=administrator.locator('[data-profile-error]');
  const done=page.locator('[data-staff-account-modal] [data-action="users-done-editor"]');
  await administratorName.fill('Invalid\u0007name');
  const invalidAdmin=page.waitForResponse(r=>r.url()===address+'/api/users/profile'&&r.request().method()==='POST');
  await done.click();
  assert.equal((await invalidAdmin).status(),400);
  await adminFeedback.waitFor();
  assert.match(await adminFeedback.innerText(),/^First Name must contain/);
  await checkValidationAppearance(page,administratorName,adminFeedback,{light:'rgb(165, 38, 38)',name:'administrator-first-name-control-character',capture:false});
  await administratorName.fill('Corrected');
  await checkValidationAppearance(page,administratorName,adminFeedback,{light:'rgb(165, 38, 38)',name:'administrator-first-name-awaiting-revalidation'});
  const savedAdmin=page.waitForResponse(r=>r.url()===address+'/api/users/profile'&&r.request().method()==='POST');
  await observePendingValidation(page,address+'/api/users/profile',()=>done.click(),adminFeedback);
  assert.equal((await savedAdmin).status(),200);
  await administrator.waitFor({state:'detached'});
  console.log('IC013–IC015 account and role feedback passed in Chromium '+page.context().browser().version()+'.');
}

async function checkAccountCards({page}) {
  const viewport=page.viewportSize();
  await page.evaluate(()=>switchTab('users'));
  const cards=page.locator('.account-metrics .stat');
  await cards.first().waitFor();
  for(const theme of ['light','dark'])for(const width of [320,390,430,480]){
    await page.setViewportSize({width,height:900});
    await page.evaluate(theme=>caffootSetTheme(theme),theme);
    assert.deepEqual(await cards.locator('.stathead > span:first-child').allTextContents(),
      ['Total Users','Administrators','Active Users','MFA Enrolled']);
    const fits=await cards.evaluateAll(items=>items.every(card=>{
      const bounds=card.getBoundingClientRect();
      const children=card.querySelectorAll('.stathead > span,.stathead svg,.statnum,.statfoot');
      return children.length===5&&[...children].every(item=>{
        const box=item.getBoundingClientRect();
        return box.width>0&&box.height>0&&box.left>=bounds.left&&box.right<=bounds.right&&
          box.top>=bounds.top&&box.bottom<=bounds.bottom&&item.scrollWidth<=item.clientWidth+1;
      });
    }));
    assert.ok(fits,theme+' '+width+' px');
  }
  await page.setViewportSize(viewport);
  await page.evaluate(()=>caffootSetTheme('light'));
}

async function checkUsersAndPermissions(session) {
  await checkAccountCards(session);
  await checkAccountValidationCorrections(session);
  const layout=userLayouts();
  const {page, context, address} = session;
  await page.evaluate(()=>switchTab('account'));
  const ownForm=page.locator('#personal-details-form');
  await ownForm.waitFor();
  await layout.measure(page,'profile');
  await checkResponsiveTabStrip(page,page.getByRole('tablist',{name:'My Account Sections'}),{narrowRows:2});
  await ownForm.locator('[name="displayName"]').fill('Support');
  await ownForm.locator('button[type="submit"]').click();
  await ownForm.locator('#personal-details-form-validation-error').filter({hasText:'This name is reserved. Please choose another.'}).waitFor();
  assert.ok(await ownForm.locator('[name="displayName"]').evaluate(el=>el===document.activeElement&&el.getAttribute('aria-invalid')==='true'));
  await layout.measure(page,'reserved');
  assert.equal((await (await context.request.get(address+'/api/account/profile')).json()).displayName,'');
  await ownForm.locator('[name="displayName"]').fill('support.person');
  const ownSaved=page.waitForResponse(r=>r.url()===address+'/api/account/profile'&&r.request().method()==='POST');
  await ownForm.locator('button[type="submit"]').click();
  assert.equal((await ownSaved).status(),200);
  await page.waitForFunction(()=>document.getElementById('toast-message').textContent==='Personal details saved.');
  await ownForm.locator('[name="email"]').fill('invalid-email');
  await ownForm.locator('button[type="submit"]').click();
  await ownForm.locator('#personal-details-form-validation-error').waitFor();
  assert.ok(await ownForm.locator('[name="email"]').evaluate(el=>el===document.activeElement&&el.getAttribute('aria-invalid')==='true'));
  assert.equal(await page.locator('#toast[data-notification-type="error"]:not(.opacity-0)').count(),0);
  await layout.measure(page,'email');
  await ownForm.locator('[name="email"]').clear();
  assert.equal(await ownForm.locator('#personal-details-form-validation-error').count(),0);
  await page.getByRole('tab',{name:'Security',exact:true}).click();
  const passwordForm=page.locator('#my-account-password-change-form');
  await passwordForm.locator('[name="currentPassword"]').fill('Fictional input');
  await passwordForm.locator('[name="newPassword"]').fill('Fictional new input');
  await passwordForm.locator('[name="confirmPassword"]').fill('Different input');
  let passwordPosts=0;
  await page.route('**/api/account/password',route=>{passwordPosts++;return route.fulfill({status:400,json:{error:'Unexpected request'}});});
  await page.locator('button[form="my-account-password-change-form"]').click();
  await passwordForm.locator('.account-form-feedback').filter({hasText:'The new passwords do not match.'}).waitFor();
  assert.ok(await passwordForm.locator('[name="confirmPassword"]').evaluate(el=>el===document.activeElement&&el.getAttribute('aria-invalid')==='true'));
  assert.equal(passwordPosts,0);
  await layout.measure(page,'password');
  await passwordForm.locator('[name="confirmPassword"]').fill('Fictional new input');
  assert.equal(await passwordForm.locator('.account-form-feedback').count(),0);
  await passwordForm.evaluate(form=>form.reset());
  await page.unroute('**/api/account/password');
  await checkNativePermissions(session);
  await page.locator('[data-role-command="create"]').click();
  await page.locator('#role-name').fill('Fictional Readers');
  await layout.measure(page,'role');
  await page.locator('#role-definition-form select[name="Devices"]').selectOption('read');
  await page.route('**/api/users/roles/preview',route=>route.fulfill({status:400,json:{error:'A role name must contain 1 to 80 printable characters'}}));
  await page.locator('button[form="role-definition-form"]').click();
  await page.locator('#role-definition-form .account-form-feedback').waitFor();
  await layout.measure(page,'role-rejected');
  assert.ok(await page.locator('#role-name').evaluate(field=>field===document.activeElement&&field.getAttribute('aria-invalid')==='true'));
  assert.equal(await page.locator('#role-definition-form select[name="Devices"]').inputValue(),'read');
  await page.locator('#role-name').fill('Corrected role');
  await page.locator('#role-name').fill('Fictional Readers');
  await page.unroute('**/api/users/roles/preview');
  await page.locator('button[form="role-definition-form"]').click();
  await page.locator('[data-role-command="confirm"]').waitFor();
  assert.match(await page.locator('[data-role-layer]').last().innerText(), /Affected Accounts/);
  await layout.measure(page,'impact');
  assert.match(await page.locator('[data-role-layer]').last().innerText(), /Before: No role/);
  assert.match(await page.locator('[data-role-layer]').last().innerText(), /Review what will change before confirming\./);
  const before = await (await context.request.get(address + '/api/users')).json();
  assert.ok(!JSON.stringify(before).includes('Fictional Readers'));
  await page.locator('[data-role-command="confirm"]').click();
  await page.waitForFunction(() => [...document.querySelectorAll('.role-catalogue-row')].some(row => row.textContent.includes('Fictional Readers')));
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('users'));
  await page.locator('[data-action="select-users-section"][data-tab="roles"]').click();
  assert.ok(await page.getByText('Fictional Readers', {exact: true}).isVisible());
  // Account controls operate separately from the unsaved personal details.
  const current = await (await context.request.get(address + '/api/session')).json();
  const created = await context.request.post(address + '/api/staff-members', {
    headers: {Origin: address, 'X-CSRF-Token': current.csrf_token},
    data: {firstName: 'Morgan', lastName: 'Reader', login: {username: 'morgan.reader', password: 'Fictional reader password'}}});
  assert.equal(created.status(), 200, await created.text());
  const person = (await created.json()).staffMember;
  const catalogue = async () => (await (await context.request.get(address + '/api/users')).json());
  const profile = async () => (await catalogue()).users.find(user => user.id === person.accountId).profile;
  await openStaffAccount(page, 'morgan.reader');
  const modal = page.locator('[data-staff-account-modal]');
  const done = modal.locator('[data-action="users-done-editor"]');
  assert.equal(await done.innerText(),'Close Window');
  const close = modal.locator('[data-action="users-close-editor"]').first();
  assert.deepEqual(await modal.getByRole('tab').allTextContents(), ['Personal Details', 'Roles', 'Permissions', 'Account Controls']);
  await checkResponsiveTabStrip(page,modal.getByRole('tablist',{name:'Manage Permissions'}),{naturalWrap:true,footer:done});
  await layout.measure(page,'personal');
  await page.locator('#user-display-name').fill('  AdMiN  ');
  await modal.locator('#user-email').fill('invalid-email');
  await done.click();
  const reservedFeedback=modal.locator('[data-profile-error]');
  await reservedFeedback.waitFor();
  await layout.measure(page,'personal-invalid');
  assert.equal(await reservedFeedback.innerText(),'This name is reserved. Please choose another.');
  assert.ok(await modal.locator('#user-display-name').evaluate(el=>el===document.activeElement&&el.getAttribute('aria-invalid')==='true'));
  assert.equal(await done.innerText(),'Save Personal Details & Close Window');
  assert.equal(await page.locator('#user-display-name').inputValue(),'  AdMiN  ');
  assert.equal(await modal.locator('#user-email').getAttribute('aria-invalid'),'true');
  assert.equal((await profile()).displayName,'');
  await page.locator('#user-display-name').fill('Unsaved reader');
  assert.equal(await modal.locator('#user-display-name').getAttribute('aria-invalid'),null);
  assert.equal(await modal.locator('#user-email').getAttribute('aria-invalid'),'true');
  await modal.locator('[data-account-tab="permissions"]').click();
  await layout.measure(page,'permissions');
  await done.click();
  assert.equal(await modal.locator('[data-account-tab="personal"]').getAttribute('aria-selected'),'true');
  assert.ok(await modal.locator('#user-email').evaluate(field=>field===document.activeElement&&field.getAttribute('aria-invalid')==='true'));
  await modal.locator('#user-email').clear();
  await modal.locator('[data-account-tab="controls"]').click();
  const active = modal.locator('[data-user-editor-operation="active"]');
  await active.click();
  await page.getByRole('button', {name: 'Enable Login', exact: true}).waitFor();
  await layout.measure(page,'controls');
  await active.click();
  await page.getByRole('button', {name: 'Disable Login', exact: true}).waitFor();
  assert.ok(await modal.getByRole('button',{name:'Make Administrator',exact:true}).isDisabled());
  assert.equal(await modal.locator('.danger-zone strong').textContent(),'Delete User');
  assert.ok(await modal.locator('[data-user-editor-operation="delete"]').isEnabled());
  await modal.locator('[data-account-tab="personal"]').click();
  assert.equal(await page.locator('#user-display-name').inputValue(), 'Unsaved reader');
  assert.notEqual((await profile()).displayName, 'Unsaved reader');
  await done.click();
  await modal.waitFor({state: 'detached'});
  assert.equal((await profile()).displayName, 'Unsaved reader');
  // Real stale profile revisions must retain the draft and reveal the correct tab.
  await openStaffAccount(page, 'morgan.reader');
  await page.locator('#user-display-name').fill('Stale reader draft');
  const beforeProfile = await profile();
  const saved = await context.request.post(address + '/api/users/profile', {
    headers: {Origin: address, 'X-CSRF-Token': current.csrf_token},
    data: {userId: person.accountId, profile: {...Object.fromEntries(['firstName','lastName','displayName','email','revision'].map(key => [key, beforeProfile[key]])), displayName: 'Newer reader name'}}});
  assert.equal(saved.status(), 200, await saved.text());
  await modal.locator('[data-account-tab="permissions"]').click();
  await done.click();
  await modal.locator('[data-profile-error]').waitFor();
  assert.equal(await modal.locator('[data-account-tab="personal"]').getAttribute('aria-selected'), 'true');
  assert.equal(await page.locator('#user-display-name').inputValue(), 'Stale reader draft');
  assert.equal((await profile()).displayName, 'Newer reader name');
  await page.evaluate(() => switchTab('settings'));
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  assert.equal(await page.locator('#user-display-name').inputValue(), 'Stale reader draft');
  await close.click();
  await page.getByRole('button', {name: 'Discard Changes', exact: true}).click();
  await modal.waitFor({state: 'detached'});
  await openStaffAccount(page, 'morgan.reader', 'roles');
  await layout.measure(page,'roles');
  const role = (await catalogue()).roles.find(item => item.name === 'Fictional Readers');
  await modal.locator('[data-role-membership="' + role.id + '"]').click();
  await page.locator('[data-role-command="confirm"]').click();
  await page.locator('[data-role-layer]').waitFor({state: 'detached'});
  await done.click();
  await modal.waitFor({state: 'detached'});
  // Seed only MFA enrolment for the already granted account; sign-in itself is tested separately.
  session.python(`import sqlite3,sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?", (sys.argv[2], int(sys.argv[3])))
`, [require('node:path').join(session.tmp, 'inventory.sqlite3'), session.credentials.secret, String(person.accountId)]);
  const reader = await session.browser.newContext({ignoreHTTPSErrors: true});
  try {
    const login = await reader.request.post(address + '/api/login', {headers: {Origin: address},
      data: {username: 'morgan.reader', password: 'Fictional reader password', mfa_code: session.mfaCode(session.credentials.secret)}});
    assert.equal(login.status(), 200, await login.text());
    const restricted = await reader.newPage();
    restricted.on('pageerror', error => session.errors.push(error.message));
    await restricted.goto(address + '/inventory#devices');
    await restricted.locator('#app[aria-busy="false"]').waitFor();
    await restricted.evaluate(() => {activeDeviceDetailsTab = 'inventory'; switchTab('devices');});
    const device = restricted.locator('button.device-name[data-id="visual-device-4"]');
    await device.waitFor();
    assert.equal(await restricted.locator('[data-action="open-device-modal"]:visible, [data-select-device-supplier]:visible').count(), 0);
    await device.click();
    await restricted.locator('#device-details-tab-assigned').waitFor();
    await layout.measure(restricted,'restricted');
    for(const action of ['edit-device-from-details','delete-device-from-details','duplicate-device-from-details',
      'duplicate-device-single','duplicate-device-multiple']){
      assert.equal(await restricted.locator('[data-action="'+action+'"]:visible').count(),0,action);
    }
    const duplicate=restricted.locator('.device-details-action-footer details.device-menu');
    assert.equal(await duplicate.count(),1);
    assert.ok(await duplicate.evaluate(disclosure=>{
      const summary=disclosure.querySelector('summary');
      summary.focus();
      return disclosure.hidden&&document.activeElement!==summary;
    }),'The hidden Duplicate disclosure must not accept focus');
    assert.equal(await restricted.locator('#sidebar [data-tab="users"]:visible').count(), 0);
    assert.equal((await reader.request.get(address + '/api/users')).status(), 403);
  } finally {
    await reader.close();
  }
  // A pending personal-details save cannot be dismissed or submitted again after session expiry.
  await openStaffAccount(page, 'morgan.reader');
  await page.locator('#user-display-name').fill('Expired session draft');
  let release, started;
  const held = new Promise(resolve => {release = resolve;});
  const pending = new Promise(resolve => {started = resolve;});
  let requests = 0;
  await page.route('**/api/users/profile', async route => {
    requests++;
    started();
    await held;
    await route.continue();
  });
  await done.click();
  await pending;
  try {
    assert.ok(await done.isDisabled());
    assert.ok(await close.isDisabled());
    await layout.measure(page,'pending');
    await page.keyboard.press('Escape');
    // The outer workspace wrapper has no visible box of its own.
    await modal.getByRole('dialog').waitFor({state: 'visible'});
    assert.equal(await modal.count(), 1);
    await done.dispatchEvent('click');
    assert.equal(requests, 1);
    session.python(`import sqlite3,sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("DELETE FROM account_sessions")
`, [require('node:path').join(session.tmp, 'inventory.sqlite3')]);
  } finally {
    release();
  }
  await page.waitForURL('**/setup*');
  assert.equal(await modal.count(), 0);
  layout.finish();
}

module.exports.runNative = () => run(checkNativePermissions);
module.exports.runValidationCorrections = () => run(checkAccountValidationCorrections);
if (require.main === module) run(checkUsersAndPermissions).catch(error => {console.error(error); process.exitCode = 1;});
