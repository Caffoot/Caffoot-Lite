// Follow first setup and sign-in through the public forms, including safe cancellation.
const assert = require('node:assert/strict');
const {run, mfaCode} = require('../fixtures/browser-session.cjs');

const {layoutSuite}=require('../fixtures/ui-layout.cjs');
const one={count:1}, action={count:1,reachable:true,title:true};
const label={direct:true,title:true,contrast:true};
const error={'#message[role="alert"]':{count:1,contrast:true}};
function screen(root,required,rules,role='visitor') {
  return {source:'setup.html',root,required,role,rules:()=>rules};
}
function entry(required,rules,role) {
  return screen('#form',required,{'label.field':label,'#submit':action,...rules},role);
}

async function assertAuthError(field,message){
  assert.equal(await field.getAttribute('aria-invalid'),'true');
  const actual=await field.evaluate(input=>(input.getAttribute('aria-describedby')||'').split(/\s+/)
    .map(id=>document.getElementById(id)).filter(el=>el?.matches('.auth-field-error:not([hidden])')&&el.textContent.trim()).map(el=>el.textContent));
  assert.deepEqual(actual,[message]);
}

async function checkAuthentication({page, address, python, tmp}) {
  const owner='first administrator', staff='temporary password holder';
  const mfa={'#code':one,'#credentials':{present:1,count:0}};
  const change={'#new-password':one,'#confirm-new-password':one,'.show-password':{count:2},'#back-to-login':action};
  const recovery={'label.field':label,'button[type="submit"]':action};
  const layout=layoutSuite({
    welcome:screen('#welcome-flow','#get-started',{'#get-started':action},owner),
    setup:entry('#username',{'#confirm-password':one,'.show-password':{count:2},'#back-to-welcome':action},owner),
    reserved:entry('#username:focus',error,owner),
    reveal:entry('#password[type="text"]',{'[data-reveal="password"]:focus':{text:'Hide'}},owner),
    mismatch:entry('#confirm-password',error,owner),
    enrol:entry('#enrolment details[open]',{...mfa,'#setup-qr':one},owner),
    complete:screen('#setup-complete','#setup-continue-sign-in',{'#setup-continue-sign-in':action},owner),
    login:{...entry('#username',{'#confirm-password':{count:0,present:1},'.show-password':one,
      'input':{count:2,size:{height:46},css:{fontSize:'13px',fontWeight:'550'}},
      'label.field':{...label,css:{fontSize:'11px',fontWeight:'750',gap:'8px'}},
      '#submit':{...action,size:{height:46}}}),gutter:21},
    challenge:entry('#code:focus',{...mfa,'#back-to-login':action}),
    denied:entry('#password:focus',error),expired:entry('#username',error),
    request:screen('#recovery-request-form','[name="username"]',recovery),
    confirm:screen('#recovery-confirm-form','[name="token"]',{...recovery,'[name="mfa_code"]':one,'input[type="password"]':{count:2}}),
    temporary:entry('#new-password',change,staff),
    'temporary-invalid':entry('#confirm-new-password',{...change,...error},staff),
    required:entry('#enrolment details[open]',{...mfa,'#setup-qr':one,'#back-to-login':action},staff)
  });
  const database = require('node:path').join(tmp, 'inventory.sqlite3');
  await page.goto(address + '/setup');
  await layout.measure(page,'welcome');
  await page.locator('#get-started').click();
  await layout.measure(page,'setup');
  assert.ok(await page.locator('#username').evaluate(input => input === document.activeElement));
  // Every reserved name uses the existing alert and returns focus without creating an account.
  await page.locator('#password').fill('Fictional setup password!');
  await page.locator('#confirm-password').fill('Fictional setup password!');
  const reserved = ['root','admin','administrator','sudo','system','sysadmin','superuser',
    'support','security','caffoot','caffoot-admin','caffoot-system'];
  for (const name of reserved) {
    for (const candidate of [name, name.toUpperCase(), '  '+name+'  ']) {
      await page.locator('#username').fill(candidate);
      await page.locator('#submit').click();
      assert.equal(await page.locator('#message').innerText(), 'This name is reserved. Please choose another.');
      assert.ok(await page.locator('#username').evaluate(input => input === document.activeElement));
    }
  }
  assert.equal(python(`import sqlite3,sys
with sqlite3.connect(sys.argv[1]) as db:
    print(db.execute("SELECT count(*) FROM accounts").fetchone()[0])`, [database]), '0');
  // The server also rejects creation when browser validation is bypassed.
  await layout.measure(page,'reserved');
  const rejected = await page.request.post(address+'/api/setup', {headers:{Origin:address},
    data:{username:' Admin ',password:'Fictional setup password!'}});
  assert.equal(rejected.status(),400);
  assert.equal((await rejected.json()).error,'This name is reserved. Please choose another.');
  await page.locator('#username').fill('owner');
  await page.locator('#password').fill('Fictional setup password!');
  await page.locator('[data-reveal="password"]').click();
  assert.equal(await page.locator('#password').getAttribute('type'), 'text');
  await layout.measure(page,'reveal');
  await page.keyboard.press('Space');
  assert.equal(await page.locator('#password').getAttribute('type'),'password');
  await page.locator('#confirm-password').fill('Mismatch');
  await page.locator('#submit').click();
  assert.match(await page.locator('#message').innerText(), /passwords do not match/);
  await layout.measure(page,'mismatch');
  let setupPosts=0;const countSetup=request=>{if(request.method()==='POST'&&request.url().endsWith('/api/setup'))setupPosts++;};
  page.on('request',countSetup);
  const confirmation=page.locator('#confirm-password'),password=page.locator('#password');
  await confirmation.fill('');await page.locator('#submit').click();
  await assertAuthError(confirmation,'Complete this required field.');
  assert.equal(await page.locator('#message').textContent(),'');
  await confirmation.fill('Mismatch');await page.locator('#submit').click();
  await assertAuthError(confirmation,'The passwords do not match.');
  await password.fill('');await page.locator('#submit').click();
  await assertAuthError(password,'Complete this required field.');
  assert.equal(await confirmation.getAttribute('aria-invalid'),null);
  await password.fill('Fictional setup password!');
  await confirmation.fill('Fictional setup password!');
  assert.equal(await password.getAttribute('aria-invalid'),null);
  assert.equal(await confirmation.getAttribute('aria-invalid'),null);
  assert.equal(setupPosts,0);page.off('request',countSetup);
  await page.locator('#submit').click();
  await page.locator('#enrolment details.key > summary').click();
  await page.locator('#secret').filter({hasText: /[A-Z2-7]{32}/}).waitFor();
  const secret = await page.locator('#secret').innerText();
  await layout.measure(page,'enrol');
  assert.ok(await page.getByRole('img', {name: 'Authenticator setup QR code', exact: true}).isVisible());
  await page.locator('#code').fill('12');
  await page.locator('#submit').click();
  assert.equal(await page.locator('#code').getAttribute('aria-invalid'),'true');
  assert.match(await page.locator('#form-required-code').textContent(),/six-digit authenticator code/);
  await page.locator('#code').fill('123');assert.equal(await page.locator('#code').getAttribute('aria-invalid'),'true');
  await page.locator('#code').fill(mfaCode(secret));assert.equal(await page.locator('#code').getAttribute('aria-invalid'),null);
  await page.locator('#submit').click();
  await page.locator('#setup-complete').waitFor();
  await layout.measure(page,'complete');
  assert.equal(await page.locator('#secret').innerText(), '');
  python(`import sqlite3,sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("UPDATE accounts SET username='admin' WHERE username='owner'")`, [database]);
  await page.locator('#setup-continue-sign-in').click();
  await layout.measure(page,'login');
  await page.locator('#username').fill('admin');
  await page.locator('#password').fill('Fictional setup password!');
  await page.locator('#submit').click();
  await page.locator('#code-field').waitFor();
  assert.equal(await page.locator('#password').inputValue(), '');
  assert.ok(await page.locator('#code').evaluate(input => input === document.activeElement));
  await layout.measure(page,'challenge');
  // Leaving the second sign-in step clears both the pending password and code.
  await page.locator('#back-to-login').click();
  assert.equal(await page.locator('#password').inputValue(), '');
  await page.locator('#password').fill('wrong password');
  await page.locator('#submit').click();
  await page.waitForFunction(() => document.getElementById('message').textContent.includes('Unable to sign in'));
  assert.ok(await page.locator('#password').evaluate(input => input === document.activeElement));
  await layout.measure(page,'denied');
  await page.locator('#password').fill('Fictional setup password!');
  await page.locator('#submit').click();
  await page.locator('#code-field').waitFor();
  await page.locator('#code').fill(mfaCode(secret));
  await page.waitForURL('**/inventory');
  await page.locator('#app[aria-busy="false"]').waitFor();
  // Revoke the disposable session and let the signed-in application handle expiry.
  python(`import sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("DELETE FROM account_sessions")
`, [database]);
  await page.evaluate(() => { void fetch('/api/inventory/state', {cache: 'no-store'}).catch(() => {}); });
  await page.locator('#message').getByText('Your Session Has Ended').waitFor();
  await layout.measure(page,'expired');
  assert.equal(new URL(page.url()).pathname, '/setup');
  assert.equal(new URL(page.url()).hash, '');
  await page.locator('#password-recovery > summary').click();
  await layout.measure(page,'request');
  await page.locator('#recovery-request-form [name="username"]').fill('unknown-person');
  await page.locator('#recovery-request-form button[type="submit"]').click();
  await page.locator('#recovery-confirm-form').waitFor();
  assert.match(await page.locator('#recovery-message').innerText(), /If recovery is available/);
  await layout.measure(page,'confirm');
  const recoveryForm=page.locator('#recovery-confirm-form'),token=recoveryForm.locator('[name="token"]');
  let confirmPosts=0;
  await page.route('**/api/recovery/confirm',route=>{confirmPosts++;return route.abort('failed');});
  await token.fill('12');await recoveryForm.locator('button[type="submit"]').click();
  assert.equal(await token.getAttribute('aria-invalid'),'true');assert.ok(await token.evaluate(el=>el===document.activeElement));
  assert.match(await recoveryForm.locator('.auth-field-error').first().textContent(),/eight-digit recovery code/);
  for(const name of ['password','confirmPassword'])assert.equal(await recoveryForm.locator('[name="'+name+'"]').getAttribute('aria-invalid'),'true');
  await token.fill('123');assert.equal(await token.getAttribute('aria-invalid'),'true');
  await token.fill('12345678');assert.equal(await token.getAttribute('aria-invalid'),null);assert.equal(confirmPosts,0);
  const recoveryPassword=recoveryForm.locator('[name="password"]'),recoveryConfirmation=recoveryForm.locator('[name="confirmPassword"]');
  await recoveryPassword.fill('Fictional password');await recoveryConfirmation.fill('Mismatch');
  await recoveryForm.locator('button[type="submit"]').click();
  await assertAuthError(recoveryConfirmation,'The passwords do not match.');
  await recoveryConfirmation.fill('');await token.fill('123');
  await recoveryForm.locator('button[type="submit"]').click();
  await assertAuthError(recoveryConfirmation,'Complete this required field.');
  await assertAuthError(token,'Enter the eight-digit recovery code.');
  assert.equal(await recoveryForm.locator('#recovery-confirm-password-error').isHidden(),true);
  assert.ok(await token.evaluate(el=>el===document.activeElement));
  await recoveryConfirmation.fill('Fictional password');
  assert.equal(await recoveryConfirmation.getAttribute('aria-invalid'),null);
  assert.equal(await recoveryConfirmation.getAttribute('aria-describedby'),'recovery-message');
  await assertAuthError(token,'Enter the eight-digit recovery code.');
  assert.equal(confirmPosts,0);
  assert.equal(await recoveryForm.locator('[name="mfa_code"]').getAttribute('pattern'),null);
  await page.unroute('**/api/recovery/confirm');
  await page.locator('#recovery-back').click();
  assert.ok(await page.locator('#recovery-confirm-form').isHidden());
  assert.equal(await page.locator('#recovery-confirm-form [name="token"]').inputValue(), '');
  // A temporary password must be changed before the first session; wider access then requires MFA.
  python(`import sqlite3, sys
from backend.accounts import hash_password
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("INSERT INTO accounts(id,username,password_hash,must_change_password) VALUES(2,?,?,1)", ('staff', hash_password('Fictional temporary password')))
`, [database]);
  await page.locator('#username').fill('staff');
  await page.locator('#password').fill('Fictional temporary password');
  await page.locator('#submit').click();
  await page.locator('#change-password-fields').waitFor();
  await layout.measure(page,'temporary');
  assert.equal(await page.locator('#password').inputValue(), '');
  await page.locator('#new-password').fill('Fictional replacement password');
  await page.locator('#confirm-new-password').fill('Mismatch');
  await page.locator('#submit').click();
  assert.match(await page.locator('#message').innerText(), /passwords do not match/);
  await layout.measure(page,'temporary-invalid');
  const temporaryConfirmation=page.locator('#confirm-new-password');
  await assertAuthError(temporaryConfirmation,'The passwords do not match.');
  let changePosts=0;const countChange=request=>{if(request.method()==='POST'&&request.url().endsWith('/api/login/change-password'))changePosts++;};
  page.on('request',countChange);
  await temporaryConfirmation.fill('');await page.locator('#submit').click();
  await assertAuthError(temporaryConfirmation,'Complete this required field.');
  assert.equal(await page.locator('#message').textContent(),'');
  assert.equal(changePosts,0);page.off('request',countChange);
  await temporaryConfirmation.fill('Fictional replacement password');assert.equal(await temporaryConfirmation.getAttribute('aria-invalid'),null);
  await page.locator('#submit').click();
  await page.waitForFunction(() => document.getElementById('message').textContent.includes('Password changed successfully'));
  assert.equal(await page.locator('#new-password').inputValue(), '');
  python(`import sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("UPDATE organisation_features SET enabled=1 WHERE feature='devices'")
    db.execute("INSERT INTO account_permission_overrides VALUES(2,'Devices','read')")
`, [database]);
  await page.locator('#password').fill('Fictional replacement password');
  await page.locator('#submit').click();
  await page.locator('.required-mfa-enrolment').waitFor();
  await page.locator('#enrolment details.key > summary').click();
  await page.locator('#secret').filter({hasText: /[A-Z2-7]{32}/}).waitFor();
  const requiredSecret = await page.locator('#secret').innerText();
  await layout.measure(page,'required');
  await page.locator('#code').fill(mfaCode(requiredSecret));
  await page.locator('#submit').click();
  await page.waitForFunction(() => document.getElementById('message').textContent.includes('MFA enrolled'));
  assert.equal(await page.locator('#secret').innerText(), '');
  await page.locator('#password').fill('Fictional replacement password');
  await page.locator('#submit').click();
  await page.locator('#code-field').waitFor();
  await page.locator('#code').fill(mfaCode(requiredSecret));
  await page.waitForURL('**/inventory');
  layout.finish();
}

if (require.main === module) run(checkAuthentication, {fresh: true}).catch(error => {console.error(error); process.exitCode = 1;});
