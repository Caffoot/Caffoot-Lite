// Settings has its own controls and does not import another section's test implementation.
const assert = require('node:assert/strict');
const {run, state} = require('../fixtures/browser-session.cjs');

async function checkNativeSettings({page}) {
  await page.evaluate(() => switchTab('settings'));
  await page.locator('[data-action="select-settings-tab"][data-tab="email"]').click();
  const form = page.locator('#smtp-settings-form');
  await form.locator('[name="security"]:enabled').waitFor();
  await form.locator('[name="security"]').selectOption('none');
  assert.ok(await page.locator('#smtp-insecure-warning').isVisible());
  await form.locator('[name="security"]').selectOption('starttls');
  assert.ok(await page.locator('#smtp-insecure-warning').isHidden());
  const authenticate = form.locator('#smtp-auth');
  const toggle = form.locator('label.toggle:has(#smtp-auth)');
  assert.ok(await authenticate.isChecked());
  await toggle.locator('.toggle-slider').click();
  assert.ok(!await authenticate.isChecked());
  assert.ok(await form.locator('[name="password"]').isDisabled());
  await toggle.locator('.toggle-slider').click();
  assert.ok(await authenticate.isChecked());
  assert.ok(await form.locator('[name="password"]').isEnabled());
  const host = form.locator('[name="host"]');
  const savedHost = await host.inputValue();
  await host.fill('unsaved.example.test');
  await page.evaluate(() => switchTab('account'));
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  assert.equal(await host.inputValue(), 'unsaved.example.test');
  await host.fill(savedHost);
  await page.locator('[data-action="select-settings-tab"][data-tab="service-desk"]').click();
  await page.locator('#support-dates-tab').click();
  assert.equal(await page.locator('#support-dates-tab').getAttribute('aria-selected'), 'true');
  assert.ok(await page.locator('#main-content footer.footer').isVisible());
  const supportTabs = page.getByRole('tablist', {name: 'Service Desk Settings'});
  await page.setViewportSize({width: 390, height: 900});
  assert.equal(await supportTabs.evaluate(tabs => getComputedStyle(tabs).display), 'grid');
  await page.setViewportSize({width: 1440, height: 950});
  const excluded = page.locator('[data-support-form="add-date"]');
  const dateText = excluded.locator('.caffoot-uk-date-text');
  await dateText.waitFor();
  await dateText.fill('29/02/2024');
  await dateText.press('Tab');
  assert.equal(await excluded.locator('input[type="date"]').inputValue(), '2024-02-29');
  await excluded.locator('.caffoot-uk-date-trigger').click();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  assert.equal(await dateText.inputValue(), '01/03/2024');
  assert.ok(await dateText.evaluate(input => input === document.activeElement));
  await dateText.fill('31/02/2024');
  await dateText.press('Tab');
  assert.equal(await dateText.getAttribute('aria-invalid'), 'true');
  assert.equal(await excluded.locator('input[type="date"]').inputValue(), '');
}

async function checkSettings(session) {
  const {page} = session;
  await page.evaluate(() => switchTab('settings'));
  // The existing badge headings must remain readable without changing their titles.
  for(const theme of ['light','dark']){
    await page.evaluate(theme=>caffootSetTheme(theme),theme);
    for(const width of [390,1440]){
      await page.setViewportSize({width,height:950});
      for(const [tab,title] of [['data','Back Up Your Docker Data'],['email','Outgoing Email Settings'],['maintenance','Inventory Safety Check']]){
        await page.locator('button[role="tab"][data-action="select-settings-tab"][data-tab="'+tab+'"]').click();
        const card=page.locator('.settings-badge-heading').filter({has:page.getByRole('heading',{name:title,exact:true})});
        await card.waitFor({state:'visible'});
        const layout=await card.evaluate(el=>{
          const heading=el.querySelector('.heading-fill'),badge=el.querySelector('.mini-tag');
          const h=heading.getBoundingClientRect(),b=badge.getBoundingClientRect(),outer=el.getBoundingClientRect();
          return {fits:heading.scrollWidth<=heading.clientWidth+1&&heading.scrollHeight<=heading.clientHeight+1&&b.right<=outer.right+1,
            below:b.top>=h.bottom-1};
        });
        assert.ok(layout.fits,title+' is clipped in '+theme+' at '+width);
        if(width===390)assert.ok(layout.below,title+' badge does not wrap beneath its heading');
      }
    }
  }
  await page.evaluate(()=>caffootSetTheme('light'));
  await page.locator('[data-action="select-settings-tab"][data-tab="maintenance"]').click();
  const maintenance=page.locator('.card').filter({has:page.getByRole('heading',{name:'Maintenance Safeguards',exact:true})});
  assert.equal((await maintenance.innerText()).replace(/\s+/g,' ').trim(),'Maintenance Safeguards Administrator permissions, confirmation steps and safety checks protect your saved data.');
  const safetyStatus=page.locator('#safety-status'),safetyResult=page.locator('#safety-result');
  const safetyButton=page.locator('[data-action="check-inventory-safety"]');
  assert.equal(await safetyStatus.innerText(),'Ready To Check');
  let safetyDialogs=0;
  const unexpectedDialog=async dialog=>{safetyDialogs++;await dialog.dismiss();};
  page.on('dialog',unexpectedDialog);
  await safetyButton.click();
  await page.waitForFunction(()=>document.getElementById('safety-status').textContent==='Passed');
  assert.match(await safetyResult.innerText(),/IPAM records checked/);
  await page.locator('button[role="tab"][data-action="select-settings-tab"][data-tab="data"]').click();
  await page.locator('[data-action="select-settings-tab"][data-tab="maintenance"]').click();
  assert.equal(await safetyStatus.innerText(),'Passed');
  await page.route('**/api/inventory/state',route=>route.fulfill({status:503,json:{error:'Fictional storage failure'}}));
  await safetyButton.click();
  await page.waitForFunction(()=>document.getElementById('safety-status').textContent==='Failed');
  assert.doesNotMatch(await safetyResult.innerText(),/records checked/);
  await page.unroute('**/api/inventory/state');
  await safetyButton.click();
  await page.waitForFunction(()=>document.getElementById('safety-status').textContent==='Passed');
  const savedInventory=await state(page);
  const duplicate=structuredClone(savedInventory);
  duplicate.devices.push({...duplicate.devices[0]});
  await page.route('**/api/inventory/state',route=>route.fulfill({status:200,json:duplicate}));
  await safetyButton.click();
  await page.waitForFunction(()=>document.getElementById('safety-status').textContent==='Action Required');
  assert.match(await safetyResult.innerText(),/Duplicate or missing device ID/);
  await page.unroute('**/api/inventory/state');
  await safetyButton.click();
  await page.waitForFunction(()=>document.getElementById('safety-status').textContent==='Passed');
  const restricted=structuredClone(savedInventory);
  restricted.sections={...restricted.sections,Racks:false};
  restricted.editPermissions={...restricted.editPermissions,Racks:false};
  restricted.racks=[];restricted.rackAccessories=[];
  await page.route('**/api/inventory/state',route=>route.fulfill({status:200,json:restricted}));
  await safetyButton.click();
  await page.waitForFunction(()=>document.getElementById('safety-status').textContent==='Unavailable');
  assert.ok(await safetyButton.isDisabled());
  assert.doesNotMatch(await safetyResult.innerText(),/records checked/);
  await page.unroute('**/api/inventory/state');
  assert.equal(safetyDialogs,0);
  page.off('dialog',unexpectedDialog);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>switchTab('settings'));
  await page.locator('[data-action="select-settings-tab"][data-tab="maintenance"]').click();
  assert.equal(await safetyStatus.innerText(),'Ready To Check');
  assert.deepEqual(await state(page),savedInventory);
  await page.locator('[data-action="select-settings-tab"][data-tab="email"]').click();
  const smtp=page.locator('#smtp-settings-form');
  await smtp.locator('[name="host"]:enabled').waitFor();
  const host=smtp.locator('[name="host"]'),sender=smtp.locator('[name="fromEmail"]');
  await host.clear();
  await sender.clear();
  const previousToast=await page.locator('#toast-message').textContent();
  await smtp.getByRole('button',{name:'Save Email Settings'}).click();
  await smtp.locator('.account-form-feedback').waitFor();
  assert.ok(await host.evaluate(field=>field===document.activeElement&&field.getAttribute('aria-invalid')==='true'));
  assert.equal(await smtp.locator('.account-form-feedback').count(),1);
  assert.notEqual(await sender.getAttribute('aria-invalid'),'true');
  assert.equal(await page.locator('#toast-message').textContent(),previousToast);
  await host.fill('mail.example.test');
  assert.equal(await smtp.locator('.account-form-feedback').count(),0);
  assert.notEqual(await host.getAttribute('aria-invalid'),'true');
  await smtp.getByRole('button',{name:'Save Email Settings'}).click();
  await smtp.locator('.account-form-feedback').waitFor();
  assert.ok(await sender.evaluate(field=>field===document.activeElement&&field.getAttribute('aria-invalid')==='true'));
  assert.equal(await page.locator('#toast-message').textContent(),previousToast);
  await sender.fill('sender@example.test');
  await smtp.locator('[name="port"]').fill('587');
  await page.route('**/api/settings/email',route=>route.request().method()==='POST'
    ?route.fulfill({status:400,json:{error:'Invalid SMTP server address'}}):route.continue());
  await smtp.getByRole('button',{name:'Save Email Settings'}).click();
  await smtp.locator('.account-form-feedback').filter({hasText:'Invalid SMTP server address'}).waitFor();
  assert.equal(await smtp.locator('.account-form-feedback').count(),1);
  assert.equal(await sender.inputValue(),'sender@example.test');
  await sender.fill('other@example.test');
  assert.equal(await smtp.locator('.account-form-feedback').count(),1);
  await host.fill('corrected.example.test');
  assert.equal(await smtp.locator('.account-form-feedback').count(),0);
  await page.unroute('**/api/settings/email');
  await smtp.getByRole('button',{name:'Discard Changes'}).click();
  await checkNativeSettings(session);
  await page.locator('#support-categories-tab').click();
  const categoryForm=page.locator('[data-support-form="add-category"]');
  const categoryName=categoryForm.locator('[name="name"]');
  await categoryForm.getByRole('button',{name:'Add Category'}).click();
  await categoryForm.locator('.account-form-feedback').waitFor();
  assert.ok(await categoryName.evaluate(field=>field===document.activeElement&&field.getAttribute('aria-invalid')==='true'));
  await categoryName.fill('Fictional category');
  await page.route('**/api/settings/service-desk',route=>route.request().method()==='POST'
    ?route.fulfill({status:400,json:{error:'A category with this name already exists, including hidden categories.'}}):route.continue());
  await categoryForm.getByRole('button',{name:'Add Category'}).click();
  await categoryForm.locator('.account-form-feedback').filter({hasText:'A category with this name already exists'}).waitFor();
  await categoryName.clear();
  await categoryName.fill('Corrected category');
  assert.equal(await categoryForm.locator('.account-form-feedback').count(),0);
  await categoryName.clear();
  await page.unroute('**/api/settings/service-desk');
  await page.locator('[data-support-action="rename-category"]').first().click();
  const rename = page.locator('.service-desk-settings dialog [name="name"]');
  await rename.fill('Unsaved category name');
  await page.keyboard.press('Escape');
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  assert.equal(await rename.inputValue(), 'Unsaved category name');
  await page.locator('[data-support-cancel]').click();
  await page.getByRole('button', {name: 'Discard Changes', exact: true}).click();
  await rename.waitFor({state: 'hidden'});
  const before = await state(page);
  await page.locator('[data-action="select-settings-tab"][data-tab="features"]').click();
  await page.getByRole('button', {name: 'Discard Changes', exact: true}).click();
  const devices = page.locator('[data-optional-feature="devices"]');
  await devices.waitFor();
  page.once('dialog', dialog => dialog.dismiss());
  await devices.click();
  assert.ok(await devices.isChecked());
  assert.deepEqual(await state(page), before);
  // A rejected feature save restores the saved switch value and explains the failure.
  await page.route('**/api/settings/features', async route => {
    if (route.request().method() === 'POST') await route.fulfill({status: 503, json: {error: 'Fictional storage failure'}});
    else await route.continue();
  });
  page.once('dialog', dialog => dialog.accept());
  const rejected = page.waitForResponse(r => r.url().endsWith('/api/settings/features') && r.request().method() === 'POST');
  await devices.click();
  assert.equal((await rejected).status(), 503);
  await page.locator('[data-optional-feature="devices"]:checked:enabled').waitFor();
  assert.deepEqual(await state(page), before);
  await page.unroute('**/api/settings/features');
  await page.locator('[data-action="select-settings-tab"][data-tab="email-templates"]').click();
  await page.locator('#email-subject').waitFor();
  assert.ok(await page.locator('#preview-email').isVisible());
  // Publishing is separate from editing and saving a draft; preview is not a save.
  const subject = page.locator('#email-subject');
  await subject.fill('{{fictional_unsupported_placeholder}}');
  await page.locator('#email-wording-validation').filter({hasText:'This template does not support one or more placeholders.'}).waitFor();
  assert.equal(await subject.getAttribute('aria-invalid'),'true');
  await page.locator('#save-draft').click();
  await page.locator('#email-wording-validation').waitFor();
  assert.equal(await page.locator('#email-wording-validation').count(),1);
  assert.equal(await page.locator('#email-preview-feedback').innerText(),'');
  await subject.fill('Fictional notification subject');
  assert.equal(await page.locator('#template-status').innerText(), 'Unsaved Changes');
  assert.ok(await page.locator('#publish').isDisabled());
  await page.waitForFunction(() => document.getElementById('preview-subject').textContent === 'Fictional notification subject');
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('[data-action="select-settings-tab"][data-tab="features"]').click();
  assert.equal(await subject.inputValue(), 'Fictional notification subject');
  page.once('dialog', dialog => dialog.dismiss());
  await page.evaluate(() => switchTab('account'));
  assert.equal(await subject.inputValue(), 'Fictional notification subject');
  await page.locator('#save-draft').click();
  await page.waitForFunction(() => document.getElementById('template-status').textContent === 'Saved Draft Ready');
  assert.ok(await page.locator('#publish').isEnabled());
  await page.locator('#publish').click();
  await page.waitForFunction(() => document.getElementById('editor-feedback').textContent.includes('Template published'));
  assert.ok(await page.locator('#publish').isDisabled());
  await page.locator('#send-test').click();
  await page.locator('#email-recipient-validation').waitFor();
  assert.ok(await page.locator('#test-email-address').evaluate(field=>field===document.activeElement&&field.getAttribute('aria-invalid')==='true'));
  await page.locator('#test-email-address').fill('recipient@example.test');
  assert.equal(await page.locator('#email-recipient-validation').count(),0);
  await page.locator('#email-branding-tab').click();
  const company=page.locator('#company-name'),savedCompany=await company.inputValue();
  await company.clear();
  await page.locator('#save-branding').click();
  await page.locator('#email-branding-validation').filter({hasText:'Enter a Company Name of up to 80 characters.'}).waitFor();
  assert.ok(await company.evaluate(field=>field===document.activeElement&&field.getAttribute('aria-invalid')==='true'));
  await company.fill(savedCompany);
  assert.equal(await page.locator('#email-branding-validation').count(),0);
  await page.locator('#logo-upload').setInputFiles({name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('not an image')});
  await page.locator('#email-branding-validation').filter({hasText:'The selected logo is not a valid PNG or JPEG.'}).waitFor();
  assert.ok(await page.locator('#choose-logo').evaluate(button=>button===document.activeElement&&!button.disabled&&button.getAttribute('aria-invalid')==='true'));
  // Date fields keep ISO values for saving while displaying British calendar dates.
  const conversions = await page.evaluate(() => [
    caffootUkDates.toIso('29/02/2024'), caffootUkDates.toIso('29/02/2025'),
    caffootUkDates.toUk('2026-12-03')]);
  assert.deepEqual(conversions, ['2024-02-29', '', '03/12/2026']);
  for (const theme of ['light', 'dark', 'system']) {
    await page.evaluate(theme => caffootSetTheme(theme), theme);
    assert.equal(await page.evaluate(() => localStorage.getItem('caffoot_theme_preference')), theme);
  }
  // System theme changes are delivered asynchronously by the media-query change event.
  await page.emulateMedia({colorScheme: 'dark'});
  await page.waitForFunction(() => document.documentElement.classList.contains('dark'));
  assert.ok(await page.locator('html').evaluate(root => root.classList.contains('dark')));
  await page.emulateMedia({colorScheme: 'light'});
  await page.waitForFunction(() => !document.documentElement.classList.contains('dark'));
  assert.ok(!await page.locator('html').evaluate(root => root.classList.contains('dark')));
  const account = page.getByRole('button', {name: 'Open My Account', exact: true});
  await account.focus();
  assert.ok(await account.evaluate(el => el === document.activeElement));
  await account.press('Enter');
  const personal = page.locator('#personal-details-form [name="displayName"]');
  await personal.waitFor({state:'visible'});
  assert.ok(await page.locator('#profile-photo-preview').isVisible());
  assert.ok(await page.locator('#profile-photo-preview .profile-placeholder').isVisible());
  assert.equal(await page.locator('.account-hero, .account-avatar, .hero-right, .hero-small, .hero-strong, .avatar, .topavatar, .account-link, .identity-text').count(), 0);
  assert.equal(await page.locator('.hero-tags, .hero-tag, .future-grid, .future-card, .future-label, .future-icon').count(), 0);
  assert.equal(await page.locator('.preview-entry, .accent-line, .personal-demo-note, .sample-note, .bigmetric, .grid-compact, .muted-bullet, .account-inline, .email-top, .email-grid, .cmd, .import-flow, .mini-step, .statusline, .foot-note, .field-title, .toggle-row, .swatch-main, .swatch-line').count(), 0);
  assert.equal(await page.locator('.identity, .version, .copy, .arrow, .notice, .caption').count(), 0);
  const appearance = page.getByRole('group', {name: 'Appearance preference', exact: true});
  for (const theme of ['light', 'dark', 'system']) {
    assert.ok(await appearance.locator('button[data-theme="'+theme+'"]').isVisible());
  }
  assert.equal(await page.locator('.lower, .feature-row, .email-actions, .grow, .settings-value, .theme-option, .theme-swatch, .optionname, .optiondetail, .future-compact, .tab-intro').count(), 0);
  assert.ok(await page.getByRole('tablist', {name: 'My Account Sections'}).isVisible());
  assert.ok(await page.locator('#main-content footer.footer').isVisible());
  const savedName = await personal.inputValue();
  await personal.fill('Unsaved personal details');
  await page.evaluate(() => renderContent());
  assert.equal(await personal.inputValue(), 'Unsaved personal details');
  await page.getByRole('tab', {name: 'Security', exact: true}).click();
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  await page.getByRole('tab', {name: 'Security', exact: true}).click();
  await page.getByRole('button', {name: 'Discard Changes', exact: true}).click();
  await page.getByRole('tab', {name: 'Overview', exact: true}).click();
  assert.equal(await personal.inputValue(), savedName);
  await page.getByRole('tab',{name:'Help & Guides',exact:true}).click();
  const help=page.locator('.account-panel[data-section="help"]');
  const topics=help.locator('[data-action="toggle-account-help"]');
  const expected=['Getting Started','Import From v1.3.3','Devices, IPAM And Racks','Staff, Departments And My Equipment','Accounts, Roles And MFA','IT Assets And Equipment Custody','Suppliers And Equipment Lifecycle','Service Desk And Email','Audit Trail And Optional Features','Database Backup And Recovery','Appearance'];
  assert.deepEqual(await topics.evaluateAll(buttons=>buttons.map(button=>button.firstChild.textContent.trim())),expected);
  await topics.nth(2).focus();
  await page.keyboard.press('Enter');
  assert.ok(await help.getByText(/Use Devices Dashboard to review your inventory/).isVisible());
  const links=await help.locator('a[href*="/blob/"]').evaluateAll(items=>items.map(link=>({href:link.href,target:link.target,rel:link.rel})));
  assert.ok(links.length>11);
  assert.ok(links.every(link=>/\/blob\/[0-9a-f]{40}\/docs\/how-tos\/features-and-instructions\/v2\.3\.2\//.test(link.href)&&link.target==='_blank'&&link.rel.includes('noopener')));
  await page.getByRole('tab',{name:'About',exact:true}).click();
  const about=page.locator('.account-panel[data-section="about"]');
  assert.ok(await about.getByText('Free, open-source, self-hosted IT management for small businesses and home labs.',{exact:true}).isVisible());
  assert.ok(await about.getByText('v2.3.2',{exact:true}).isVisible());
  assert.ok(await about.getByRole('button',{name:'Software Licences'}).isVisible());
}

async function checkLifecycleSettings({page,context,address}) {
  const proof=await (await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':proof.csrf_token};
  const enabled=await context.request.post(address+'/api/settings/features',{
    headers,data:{feature:'equipment_lifecycle',enabled:true}
  });
  assert.equal(enabled.status(),200,await enabled.text());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>switchTab('settings'));
  await page.locator('[data-action="select-settings-tab"][data-tab="features"]').click();
  await page.locator('[data-action="open-lifecycle-settings"]').click();
  const form=page.locator('#lifecycle-settings-form');
  const warning=form.locator('[name="warrantyDays"]');
  const lifespan=form.locator('[data-type-name="Desktop"]');
  const feedback=form.locator('[data-lifecycle-settings-feedback]');
  const submit=form.getByRole('button',{name:'Save Settings'});
  assert.equal(await lifespan.getAttribute('aria-label'),'Workstation PC lifespan in years');
  const toast=await page.locator('#toast-message').textContent();
  await warning.fill('3651');
  await submit.click();
  assert.equal(await warning.getAttribute('aria-describedby'),'lifecycle-settings-feedback');
  assert.ok(await warning.evaluate(input=>input===document.activeElement));
  assert.equal(await feedback.textContent(),'Enter a whole warning period from 0 to 3,650 days.');
  assert.equal(await page.locator('#toast-message').textContent(),toast);
  await lifespan.fill('101');
  assert.ok(await feedback.isVisible());
  await warning.fill('0');
  assert.ok(await feedback.isHidden());
  await submit.click();
  assert.ok(await lifespan.evaluate(input=>input===document.activeElement));
  assert.equal(await feedback.textContent(),'Enter a whole lifespan from 1 to 100 years, or leave it blank.');
  await lifespan.fill('4');
  const route='**/api/settings/lifecycle';
  await page.route(route,request=>request.fulfill({
    status:409,json:{error:'Lifecycle Settings changed. Reopen Lifecycle Settings and try again.'}
  }));
  await submit.click();
  await feedback.waitFor();
  assert.match(await feedback.textContent(),/Lifecycle Settings changed/);
  assert.equal(await form.locator('[aria-invalid]').count(),0);
  assert.equal(await lifespan.inputValue(),'4');
  await page.unroute(route);
  await submit.click();
  await form.waitFor({state:'hidden'});
  const saved=(await (await context.request.get(address+'/api/settings/lifecycle')).json()).lifecycle;
  assert.equal(saved.warrantyDays,0);
  assert.deepEqual(saved.types.find(type=>type.name==='Desktop'),{name:'Desktop',label:'Workstation PC',years:4,archived:false});
}

module.exports.runNative = () => run(checkNativeSettings);
module.exports.checkLifecycleSettings = checkLifecycleSettings;
if (require.main === module) run(checkSettings).then(()=>run(checkLifecycleSettings))
  .catch(error => {console.error(error); process.exitCode = 1;});
