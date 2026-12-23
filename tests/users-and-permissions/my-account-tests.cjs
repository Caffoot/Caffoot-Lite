// Exercise self-service cards and voluntary MFA using a disposable linked Staff account.
const assert=require('node:assert/strict');
const {run,observePendingValidation}=require('../fixtures/browser-session.cjs');
const {layoutSuite,checkValidationAppearance,checkControlAppearance}=require('../fixtures/ui-layout.cjs');
const action={count:1,title:true,reachable:true},one={count:1};
function accountLayouts(){
 const card=(root,required,rules)=>({root,required,rules:()=>rules,role:'linked Staff Member',source:'interface/screens/my-account.html; interface/styles/my-account.css'});
 const mfa=(required,rules)=>card('.card:has(#my-account-mfa-enrolment-start-form)',required,rules);
 const removal=(required,rules)=>card('.card:has(#account-mfa-removal-form)',required,rules);
 const email=(required,rules)=>card('.personal-card',required,rules);
 return layoutSuite({
  equipment:card('[data-account-my-equipment]','[data-action="tab-equipment"]',{'button':{...action,text:'Open My Equipment',readable:true}}),
  tickets:card('[data-account-my-tickets]','[data-action="tab-my-tickets"]',{'button':{...action,text:'Open My Tickets',readable:true}}),
  preferences:card('.card:has(.appearance-buttons)','.appearance-buttons',{'[data-theme]':{count:3,title:true,reachable:true}}),
  photo:email('#photo-remove',{'#photo-remove':action,'#photo-preview-image':one}),
  'email-start':email('#account-email-verification:not([hidden])',{'#request-email-verification':action,'#cancel-email-verification':action,'#email-verification-code-fields':{present:1,count:0}}),
  'email-invalid':email('#account-email-verification-form [aria-invalid="true"]',{'.account-form-feedback':{count:1,contrast:true}}),
  'email-code':email('#email-verification-code-fields:not([hidden])',{'#request-email-verification':{...action,text:'Resend Confirmation Code'},'[name="token"]':one}),
  'email-failed':email('#email-verification-message:focus',{'#email-verification-message':{count:1,contrast:true}}),
  enrol:mfa('#my-account-mfa-enrolment-start-form:not([hidden])',{'[type="submit"]':action,'.security-band b':{count:1,title:true}}),
  'enrol-invalid':mfa('#my-account-mfa-enrolment-start-form [aria-invalid="true"]',{'.account-form-feedback':{count:1,contrast:true}}),
  qr:mfa('#my-account-mfa-setup-details:not([hidden])',{'#my-account-mfa-setup-qr':{count:1,bounded:true},'#my-account-mfa-setup-qr img':one,'#my-account-mfa-enrolment-confirm-form [type="submit"]':action}),
  key:mfa('#my-account-mfa-setup-details details[open]',{'#my-account-mfa-setup-key':{count:1,bounded:true},'#my-account-mfa-enrolment-confirm-form [type="submit"]':action}),
  'code-invalid':mfa('#my-account-mfa-enrolment-confirm-form [aria-invalid="true"]',{'.account-form-feedback':{count:1,contrast:true}}),
  enabled:removal('.optional-mfa-removal:not([open])',{'.security-band b':{count:1,text:'MFA Enabled'},'summary':action}),
  removal:removal('.optional-mfa-removal[open]',{'#account-mfa-removal-form [type="submit"]':action,'[type="password"]':one,'[name="code"]':one}),
  'removal-invalid':removal('#account-mfa-removal-form [aria-invalid="true"]',{'#account-mfa-removal-form [type="submit"]':action,'.account-form-feedback':{count:2,contrast:true}}),
  help:card('.account-panel[data-section="help"]','.expander.open',{'[data-action="toggle-account-help"]':{count:11,title:true,reachable:true,contrast:true},'.expander.open .body':{count:1,contrast:true}}),
  about:card('.account-panel[data-section="about"]','[data-action="caffoot-licences"]',{'[data-action="caffoot-licences"]':action,'h3,h4':{title:true}})
 });
}
async function checkAccountAccessibility(page,label){
 const old=page.viewportSize(),dark=await page.evaluate(()=>document.documentElement.classList.contains('dark'));
 await page.addScriptTag({path:process.env.CAFFOOT_AXE_SOURCE||require.resolve('axe-core/axe.min.js')});
 try{
  for(const width of [1440,390,320])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:width===1440?950:844});
   await page.evaluate(async theme=>{
    const key='caffoot_theme_preference',previous=localStorage.getItem(key);
    try{localStorage.setItem(key,theme);caffootApplyTheme();}
    finally{if(previous===null)localStorage.removeItem(key);else localStorage.setItem(key,previous);}
    await Promise.allSettled(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished));
   },theme);
   const result=await page.evaluate(()=>axe.run(document.querySelector('.account-screen'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}));
   assert.deepEqual(result.violations,[],JSON.stringify({label,width,theme}));
   for(const finding of result.incomplete){
    // These unchanged chevrons are decorative; the containing button's real
    // text contrast and expanded state are checked separately, not waived.
    assert.equal(label,'help');assert.equal(finding.id,'color-contrast');
    for(const node of finding.nodes)for(const target of node.target){
     assert.ok(await page.locator(target).evaluate(el=>el.matches('[data-action="toggle-account-help"] > span[aria-hidden="true"]')&&el.textContent==='⌄'));
    }
   }
  }
 }finally{
  await page.setViewportSize(old);
  await page.evaluate(value=>{const key='caffoot_theme_preference',previous=localStorage.getItem(key);try{localStorage.setItem(key,value?'dark':'light');caffootApplyTheme();}finally{if(previous===null)localStorage.removeItem(key);else localStorage.setItem(key,previous);}},dark);
 }
}
async function checkMyAccount({context,browser,address,errors,mfaCode}){
 const layout=accountLayouts();
 const admin=await(await context.request.get(address+'/api/session')).json();
 const headers={Origin:address,'X-CSRF-Token':admin.csrf_token};
 const login={username:'account-reviewer',password:'Fictional account password'};
 const created=await context.request.post(address+'/api/staff-members',{headers,data:{firstName:'Account',lastName:'Reviewer',login}});
 assert.equal(created.status(),200,await created.text());
 const staff=(await created.json()).staffMember;
 const assigned=await context.request.post(address+'/api/equipment/assignments',{headers,data:{recipientKind:'staff',recipientId:staff.id,devices:[{id:'visual-device-4',revision:0}]}});
 assert.equal(assigned.status(),200,await assigned.text());
 const employee=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:950},locale:'en-GB'});
 try{
  await employee.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//,route=>route.abort());
  async function signIn(secret){
   const response=await employee.request.post(address+'/api/login',{headers:{Origin:address},data:{...login,...(secret?{mfa_code:mfaCode(secret)}:{})}});
   assert.equal(response.status(),200,await response.text());
  }
  await signIn();
  const page=await employee.newPage();page.setDefaultTimeout(15000);page.on('pageerror',error=>errors.push(error.message));
  const account=async()=>{await page.goto(address+'/account');await page.locator('#personal-details-form').waitFor();};
  await account();await checkAccountAccessibility(page,'overview');
  assert.equal((await employee.request.get(address+'/api/users')).status(),403);
  await layout.measure(page,'equipment');await layout.measure(page,'tickets');
  await page.locator('[data-account-my-equipment] button').click();await page.locator('.my-equipment').waitFor();
  await account();await page.locator('[data-account-my-tickets] button').click();await page.locator('[data-employee-ticket-create]').waitFor();
  await account();await layout.measure(page,'preferences');
  for(const theme of ['dark','light','system']){
   await page.locator('.appearance-buttons [data-theme="'+theme+'"]').click();
   await page.locator('.appearance-buttons [data-theme="'+theme+'"][aria-pressed="true"]').waitFor();
   assert.equal(await page.evaluate(()=>localStorage.getItem('caffoot_theme_preference')),theme);
  }
  // A generated image is fictional test data; no external photograph is used.
  const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=4;c.getContext('2d').fillRect(0,0,4,4);return c.toDataURL('image/png').split(',')[1];});
  await page.locator('#account-photo-input').setInputFiles({name:'fictional.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await page.locator('#photo-remove').waitFor();await layout.measure(page,'photo');
  assert.equal((await employee.request.get(address+'/api/account/photo')).status(),200);
  await page.locator('#photo-remove').click();await page.locator('#photo-remove').waitFor({state:'hidden'});
  assert.equal((await employee.request.get(address+'/api/account/profile').then(r=>r.json())).hasPhoto,false);
  await page.locator('#account-email').fill('account@example.invalid');
  const saved=page.waitForResponse(r=>r.url().endsWith('/api/account/profile')&&r.request().method()==='POST');
  await page.locator('#personal-details-form [type="submit"]').click();assert.equal((await saved).status(),200);
  await page.locator('#open-email-verification:not(:disabled)').click();await layout.measure(page,'email-start');
  await page.locator('#request-email-verification').click();await page.locator('#account-email-verification-form [aria-invalid="true"]').waitFor();
  await layout.measure(page,'email-invalid');
  await page.locator('#account-email-verification-form [name="password"]').fill(login.password);
  // Only email delivery is stubbed. Codes never leave this disposable browser.
  await page.route('**/api/account/email/request',route=>route.fulfill({json:{challengeId:'fictional-challenge',message:'Fictional code requested.'}}));
  await page.locator('#request-email-verification').click();await page.locator('#email-verification-code-fields:not([hidden])').waitFor();
  await layout.measure(page,'email-code');
  await page.route('**/api/account/email/confirm',route=>route.fulfill({status:400,json:{error:'Fictional code rejected.'}}));
  await page.locator('[name="token"]').fill('01234567');await page.locator('#account-email-verification-form [type="submit"]').click();
  await page.locator('#email-verification-message:focus').waitFor();await layout.measure(page,'email-failed');
  await page.locator('#cancel-email-verification').click();
  assert.equal(await page.locator('[name="token"]').inputValue(),'');assert.equal(await page.locator('#account-email-verification-form [name="password"]').inputValue(),'');
  assert.equal(await page.locator('#open-email-verification').evaluate(e=>e===document.activeElement),true);
  assert.equal((await employee.request.get(address+'/api/account/profile').then(r=>r.json())).emailVerified,false);
  await page.unroute('**/api/account/email/request');await page.unroute('**/api/account/email/confirm');
  await page.getByRole('tab',{name:'Help & Guides',exact:true}).click();
  const help=page.locator('[data-action="toggle-account-help"]').first();
  assert.equal(await help.getAttribute('aria-expanded'),'true');await help.click();
  assert.equal(await help.getAttribute('aria-expanded'),'false');await help.click();
  assert.equal(await page.locator('[data-action="toggle-account-help"]').first().getAttribute('aria-expanded'),'true');await layout.measure(page,'help');await checkAccountAccessibility(page,'help');
  await page.getByRole('tab',{name:'About',exact:true}).click();await layout.measure(page,'about');await checkAccountAccessibility(page,'about');
  await page.getByRole('tab',{name:'Security',exact:true}).click();await layout.measure(page,'enrol');
  await page.locator('#my-account-mfa-enrolment-start-form [type="submit"]').click();
  await page.locator('#my-account-mfa-enrolment-start-form [aria-invalid="true"]').waitFor();await layout.measure(page,'enrol-invalid');
  await page.locator('#my-account-mfa-enrolment-start-form [name="password"]').fill(login.password);
  await page.locator('#my-account-mfa-enrolment-start-form [type="submit"]').click();
  await page.locator('#my-account-mfa-setup-qr img').waitFor();await layout.measure(page,'qr');
  assert.equal(await page.getByRole('img',{name:'Authenticator setup QR code',exact:true}).count(),1);
  assert.equal(await page.locator('#my-account-mfa-setup-qr img').getAttribute('alt'),'');
  await checkAccountAccessibility(page,'qr');
  await page.locator('#my-account-mfa-setup-details summary').click();await layout.measure(page,'key');
  const secret=await page.locator('#my-account-mfa-setup-key').innerText();assert.match(secret,/^[A-Z2-7]{32}$/);
  await page.locator('#my-account-mfa-enrolment-confirm-form [name="code"]').fill('12');
  await page.locator('#my-account-mfa-enrolment-confirm-form [type="submit"]').click();
  await page.locator('#my-account-mfa-enrolment-confirm-form [aria-invalid="true"]').waitFor();await layout.measure(page,'code-invalid');
  await page.locator('#my-account-mfa-enrolment-confirm-form [name="code"]').fill(mfaCode(secret));
  await page.locator('#my-account-mfa-enrolment-confirm-form [type="submit"]').click();await page.waitForURL('**/setup*');
  assert.equal((await employee.request.get(address+'/api/account/profile')).status(),401);
  await signIn(secret);await account();await page.getByRole('tab',{name:'Security',exact:true}).click();await layout.measure(page,'enabled');
  await page.locator('.optional-mfa-removal summary').click();await layout.measure(page,'removal');
  await page.locator('#account-mfa-removal-form [type="submit"]').click();
  await page.locator('#account-mfa-removal-form [name="password"][aria-invalid="true"]:focus').waitFor();
  assert.equal(await page.locator('#account-mfa-removal-form [aria-invalid="true"]').count(),2);
  assert.equal(await page.locator('#account-mfa-removal-form [name="code"]').getAttribute('aria-invalid'),'true');
  assert.equal(await page.locator('#account-mfa-removal-form [name="password"]').getAttribute('aria-describedby'),'account-mfa-removal-form-validation-error');
  assert.equal(await page.locator('#toast[data-notification-type="error"]:not(.opacity-0)').count(),0);
  await layout.measure(page,'removal-invalid');
  await page.locator('#account-mfa-removal-form [name="password"]').fill(login.password);
  assert.equal(await page.locator('#account-mfa-removal-form [name="password"]').getAttribute('aria-invalid'),null);
  assert.equal(await page.locator('#account-mfa-removal-form [name="code"]').getAttribute('aria-invalid'),'true');
  await page.locator('#account-mfa-removal-form [name="code"]').fill(mfaCode(secret));
  await page.locator('#account-mfa-removal-form [type="submit"]').click();await page.waitForURL('**/setup#mfa-removed');
  assert.equal((await employee.request.get(address+'/api/account/profile')).status(),401);
  await signIn();await account();await page.getByRole('tab',{name:'Security',exact:true}).click();
  assert.ok(await page.locator('#my-account-mfa-enrolment-start-form').isVisible());
  const after=await(await employee.request.get(address+'/api/session')).json();assert.equal(after.is_admin,false);
  assert.equal((await employee.request.get(address+'/api/users')).status(),403);
  layout.finish();console.log('My Account: all 18 states and optional MFA lifecycle passed.');
 }finally{await employee.close();}
}
async function checkVoluntaryValidation({context,browser,address,errors,mfaCode}){
 const admin=await(await context.request.get(address+'/api/session')).json();
 const login={username:'validation-reviewer',password:'Fictional validation password'};
 const created=await context.request.post(address+'/api/staff-members',{headers:{Origin:address,'X-CSRF-Token':admin.csrf_token},data:{firstName:'Validation',lastName:'Reviewer',login}});
 assert.equal(created.status(),200,await created.text());
 const employee=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:950},locale:'en-GB'});
 try{
  const signed=await employee.request.post(address+'/api/login',{headers:{Origin:address},data:login});
  assert.equal(signed.status(),200,await signed.text());
  const page=await employee.newPage();page.on('pageerror',error=>errors.push(error.message));
  await page.goto(address+'/account');await page.locator('#personal-details-form').waitFor();
  await page.getByRole('tab',{name:'Security',exact:true}).click();
  const start=page.locator('#my-account-mfa-enrolment-start-form');
  const password=start.locator('[name="password"]');
  await checkControlAppearance(page,{password,save:start.locator('[type="submit"]')},'voluntary-mfa-ordinary');
  await password.fill('Fictional incorrect password');
  const rejected=page.waitForResponse(r=>r.url()===address+'/api/account/mfa/start');
  await start.locator('[type="submit"]').click();assert.equal((await rejected).status(),400);
  const passwordError=start.locator('[data-validation-message]');await passwordError.waitFor();
  await checkValidationAppearance(page,password,passwordError,{light:'rgb(165, 38, 38)',name:'voluntary-mfa-password',capture:false,checkTextContrast:true});
  const checkAssociation=async(form,field,error)=>{
   assert.equal(await field.getAttribute('aria-invalid'),'true');
   assert.equal(await field.getAttribute('data-validation-invalid'),'');
   assert.ok((await field.getAttribute('aria-describedby')).split(/\s+/).includes(await error.getAttribute('id')));
   assert.equal(await form.locator('[data-validation-message]').count(),1);
   assert.equal(await page.locator('#toast[data-notification-type="error"]:not(.opacity-0)').count(),0);
  };
  await password.fill(login.password);await checkAssociation(start,password,passwordError);
  const accepted=page.waitForResponse(r=>r.url()===address+'/api/account/mfa/start');
  await observePendingValidation(page,address+'/api/account/mfa/start',async()=>{
   await start.locator('[type="submit"]').click();await checkAssociation(start,password,passwordError);
  },passwordError);
  assert.equal((await accepted).status(),200);await page.locator('#my-account-mfa-setup-details:not([hidden])').waitFor();
  assert.equal(await passwordError.count(),0);assert.equal(await password.getAttribute('aria-invalid'),null);
  await page.locator('#my-account-mfa-setup-details summary').click();
  const secret=await page.locator('#my-account-mfa-setup-key').innerText();
  const confirm=page.locator('#my-account-mfa-enrolment-confirm-form');const code=confirm.locator('[name="code"]');
  const valid=mfaCode(secret);await code.fill(valid==='000000'?'111111':'000000');
  const invalidCode=page.waitForResponse(r=>r.url()===address+'/api/account/mfa/confirm');
  await confirm.locator('[type="submit"]').click();assert.equal((await invalidCode).status(),400);
  const codeError=confirm.locator('[data-validation-message]');await codeError.waitFor();
  await checkValidationAppearance(page,code,codeError,{light:'rgb(165, 38, 38)',name:'voluntary-mfa-code',capture:false,checkTextContrast:true});
  await checkControlAppearance(page,{code,save:confirm.locator('[type="submit"]')},'voluntary-mfa-code-invalid');
  await code.fill(mfaCode(secret));await checkAssociation(confirm,code,codeError);
  const confirmed=page.waitForResponse(r=>r.url()===address+'/api/account/mfa/confirm');
  await observePendingValidation(page,address+'/api/account/mfa/confirm',async()=>{
   await confirm.locator('[type="submit"]').click();await checkAssociation(confirm,code,codeError);
  },codeError);
  assert.equal((await confirmed).status(),200);await page.waitForURL('**/setup*');
  assert.equal((await employee.request.get(address+'/api/account/profile')).status(),401);
  console.log('Voluntary MFA: real password/code rejection, six rendered states each, pending associations and genuine enrolment/session termination passed.');
 }finally{await employee.close();}
}
if(require.main===module)run(checkMyAccount).then(()=>run(checkVoluntaryValidation)).catch(error=>{console.error(error);process.exitCode=1});
module.exports={checkMyAccount,checkVoluntaryValidation};
