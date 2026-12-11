// Check optional login fields, combined-save feedback and preserved Staff drafts.
const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');

async function checkStaff({page, context, address, python, tmp}) {
  await page.evaluate(() => switchTab('staff'));
  await page.locator('[data-staff-action="staff-add"]').click();
  const form = page.locator('#staff-record-form');
  await page.locator('#staff-form-first-name').fill('Morgan');
  await page.getByRole('button', {name: 'Back To Staff Members', exact: true}).click();
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  await page.evaluate(() => {caffootSetTheme('dark');renderContent();switchTab('account');});
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  assert.equal(await page.locator('#staff-form-first-name').inputValue(), 'Morgan');
  await page.locator('#staff-form-surname').fill('Reed');
  assert.ok(await page.locator('#staff-login-fields').isHidden());
  await page.locator('#staff-create-login').check();
  await page.locator('#staff-form-username').fill('morgan');
  await page.locator('#staff-form-initial-password').fill('Fictional staff password');
  await page.locator('#staff-form-confirm-initial-password').fill('Mismatch');
  await form.locator('button[type="submit"]').click();
  await form.locator('#staff-field-error').filter({hasText:'passwords do not match'}).waitFor();
  assert.equal(await page.locator('#staff-form-confirm-initial-password').getAttribute('aria-invalid'),'true');
  assert.ok(await page.locator('#staff-form-confirm-initial-password').evaluate(input=>input===document.activeElement));
  assert.equal(await page.locator('#staff-form-feedback').innerText(),'');
  assert.equal(await page.locator('#staff-form-first-name').inputValue(), 'Morgan');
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
  page.once('dialog', dialog => dialog.dismiss());
  await form.locator('[type="submit"]').click();
  assert.equal(await resolution.inputValue(), 'account');
  page.once('dialog', dialog => dialog.accept());
  await form.locator('[type="submit"]').click();
  await page.getByRole('heading', {name: 'Morg Reed', exact: true}).waitFor();
  assert.equal((await (await context.request.get(staffPath)).json()).staffMember.firstName, 'Morg');
}

if (require.main === module) run(checkStaff).catch(error => {console.error(error); process.exitCode = 1;});
