// Settings has its own controls and does not import another section's test implementation.
const assert = require('node:assert/strict');
const {run, state, observePendingValidation} = require('../fixtures/browser-session.cjs');

const {layoutSuite, checkControlAppearance} = require('../fixtures/ui-layout.cjs');
const one={count:1};
const action={count:1,reachable:true,title:true};
const feedbackRule={count:1,contrast:true};
function panel(root,required,rules={}) {
  return {root,required,role:'administrator',source:'interface/screens/settings.html',rules:()=>rules};
}

async function measureTabBorderBoxes(tabs) {
  return tabs.evaluateAll(async buttons=>{
    if(!buttons.length)return [];
    await document.fonts.ready;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const heights=await new Promise(resolve=>{
      const sizes=new Map();
      // Observe the border box in its own coordinate system, not a subtraction of viewport edges.
      const observer=new ResizeObserver(entries=>{
        for(const entry of entries)sizes.set(entry.target,entry.borderBoxSize[0].blockSize);
        if(sizes.size===buttons.length){observer.disconnect();resolve(sizes);}
      });
      for(const button of buttons)observer.observe(button,{box:'border-box'});
    });
    return buttons.map(button=>{
      const style=getComputedStyle(button);
      const {height:viewportHeight,left,right}=button.getBoundingClientRect();
      return {id:button.id,height:heights.get(button),viewportHeight,left,right,
        selected:button.getAttribute('aria-selected'),
        paint:[style.borderTopColor,style.borderTopWidth,style.borderRadius,style.backgroundColor,style.fontSize,style.fontWeight]};
    });
  });
}

async function checkEmailSettingsTabs({page}) {
  await page.evaluate(()=>switchTab('settings'));
  const go=tab=>page.locator('[data-action="select-settings-tab"][data-tab="'+tab+'"]').click();
  const support=page.getByRole('tablist',{name:'Service Desk Settings'});
  const email=page.getByRole('tablist',{name:'Email template settings sections'});
  const look=async tab=>(await measureTabBorderBoxes(tab))[0];
  for(const theme of ['light','dark']){
    await page.evaluate(theme=>caffootSetTheme(theme),theme);
    for(const width of [1440,390,320]){
      await page.setViewportSize({width,height:950});
      await go('service-desk');
      await support.getByRole('tab').first().waitFor();
      const reference=await look(support.getByRole('tab',{selected:true}));
      await go('email-templates');
      const tabs=email.getByRole('tab');
      await tabs.first().waitFor();
      assert.deepEqual(await tabs.evaluateAll(items=>items.map(item=>item.id)),['email-editor-tab','email-branding-tab']);
      const templates=email.getByRole('tab',{name:'Email Templates',exact:true});
      const branding=email.getByRole('tab',{name:'Company Branding',exact:true});
      await templates.click();
      const selected=await look(templates);
      const inactive=await look(branding);
      const diagnostic=JSON.stringify({theme,width,selected,inactive,reference});
      assert.deepEqual(selected.paint,reference.paint,diagnostic);
      assert.notDeepEqual(selected.paint,inactive.paint,diagnostic);
      assert.ok([selected,inactive].every(tab=>tab.height>=44&&tab.left>=0&&tab.right<=width),diagnostic);
      assert.equal(await email.evaluate(strip=>strip.scrollWidth<=strip.clientWidth),true,diagnostic);
      await templates.press('End');
      assert.equal(await branding.getAttribute('aria-selected'),'true');
      assert.equal(await templates.getAttribute('tabindex'),'-1');
      assert.ok(await branding.evaluate(button=>button===document.activeElement&&button.matches(':focus-visible')&&
        getComputedStyle(button).outlineStyle!=='none'));
      assert.ok(await page.locator('#email-branding-pane').isVisible());
      assert.ok(await page.locator('#email-template-pane').isHidden());
      await branding.press('ArrowLeft');
      assert.equal(await templates.getAttribute('aria-selected'),'true');
      await templates.press('ArrowRight');
      assert.equal(await branding.getAttribute('aria-selected'),'true');
      await branding.press('Home');
      assert.equal(await templates.getAttribute('aria-selected'),'true');
    }
  }
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(()=>caffootSetTheme('light'));
}

async function checkNativeSettings({page},layout) {
  await page.evaluate(() => switchTab('settings'));
  await page.locator('[data-action="select-settings-tab"][data-tab="email"]').click();
  const form = page.locator('#smtp-settings-form');
  await form.locator('[name="security"]:enabled').waitFor();
  await form.locator('[name="security"]').selectOption('none');
  assert.ok(await page.locator('#smtp-insecure-warning').isVisible());
  await layout?.measure(page,'smtp-insecure');
  await form.locator('[name="security"]').selectOption('starttls');
  assert.ok(await page.locator('#smtp-insecure-warning').isHidden());
  assert.match(await form.locator('.secret-note').innerText(), /SMTP Authentication on and the same username/);
  const authenticate = form.locator('#smtp-auth');
  const toggle = form.locator('label.toggle:has(#smtp-auth)');
  assert.ok(await authenticate.isChecked());
  await toggle.locator('.toggle-slider').click();
  assert.ok(!await authenticate.isChecked());
  assert.ok(await form.locator('[name="password"]').isDisabled());
  await layout?.measure(page,'smtp-no-auth');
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
  await layout?.measure(page,'hours');
  await page.locator('#support-dates-tab').click();
  assert.equal(await page.locator('#support-dates-tab').getAttribute('aria-selected'), 'true');
  assert.ok(await page.locator('#main-content footer.footer').isVisible());
  const supportTabs = page.getByRole('tablist', {name: 'Service Desk Settings'});
  await page.setViewportSize({width: 390, height: 900});
  assert.deepEqual(await supportTabs.evaluate(tabs => {
    const style=getComputedStyle(tabs);
    return [style.display,style.flexWrap,style.gap];
  }),['flex','wrap','2px']);
  for (const theme of ['light','dark']) {
    await page.evaluate(theme=>caffootSetTheme(theme),theme);
    for (const width of [1440,390,320]) {
      await page.setViewportSize({width,height:900});
      await supportTabs.getByRole('tab').last().waitFor();
      const bounds=await measureTabBorderBoxes(supportTabs.getByRole('tab'));
      assert.equal(bounds.length,3);
      assert.equal(bounds.filter(tab=>tab.selected==='true').length,1);
      assert.ok(bounds.every(tab=>tab.height>=44&&tab.left>=0&&tab.right<=width),
        'Service Desk tabs at '+width+' px '+theme+': '+JSON.stringify(bounds));
    }
  }
  await page.evaluate(()=>caffootSetTheme('light'));
  await page.locator('#support-dates-tab').waitFor();
  await page.locator('#support-dates-tab').focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('#support-categories-tab').getAttribute('aria-selected'),'true');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.locator('#support-dates-tab').getAttribute('aria-selected'),'true');
  await page.setViewportSize({width: 1440, height: 950});
  const excluded = page.locator('[data-support-form="add-date"]');
  const dateText = excluded.locator('.caffoot-uk-date-text');
  await dateText.waitFor();
  const reason=excluded.locator('[name="reason"]'),submitDate=excluded.locator('button[type="submit"]');
  await submitDate.click();
  assert.ok(await dateText.evaluate(input=>input===document.activeElement));
  assert.equal(await dateText.getAttribute('aria-invalid'),'true');
  assert.match(await excluded.locator('.caffoot-uk-date-error').innerText(),/Enter a date/);
  assert.equal(await reason.getAttribute('aria-invalid'),'true');
  await reason.focus();
  assert.equal(await dateText.getAttribute('aria-invalid'),'true');
  assert.match(await excluded.locator('.caffoot-uk-date-error').innerText(),/Enter a date/);
  await dateText.fill('31/02/2026');await submitDate.click();
  assert.ok(await dateText.evaluate(input=>input===document.activeElement));
  assert.match(await excluded.locator('.caffoot-uk-date-error').innerText(),/real calendar date/);
  assert.equal(await reason.getAttribute('aria-invalid'),'true');
  await reason.fill('Fictional reason');await reason.fill('');
  await layout?.measure(page,'dates');
  await dateText.fill('29/02/2024');
  assert.equal(await excluded.locator('.caffoot-uk-date-error').innerText(),'');
  assert.equal(await dateText.getAttribute('aria-invalid'),'false');
  await dateText.press('Tab');
  assert.equal(await excluded.locator('input[type="date"]').inputValue(), '2024-02-29');
  await excluded.locator('.caffoot-uk-date-trigger').click();
  await layout?.measure(page,'calendar');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  assert.equal(await dateText.inputValue(), '01/03/2024');
  assert.ok(await dateText.evaluate(input => input === document.activeElement));
  await dateText.fill('31/02/2024');
  await dateText.press('Tab');
  assert.equal(await dateText.getAttribute('aria-invalid'), 'true');
  await layout?.measure(page,'date-invalid');
  assert.equal(await excluded.locator('input[type="date"]').inputValue(), '');
}

async function checkSettings(session) {
  const {page} = session;
  const smtpState=extra=>panel('#smtp-settings-form','[name="host"]',{
    '[name="security"]':one,'[name="port"]':one,
    '[type="submit"]':{text:'Save Email Settings'},'[type="button"]':{text:'Discard Changes'},...extra
  });
  const featureState=panel('#optional-feature-cards','[data-optional-feature="devices"]',{
    '[data-feature-card]':{count:6},'[data-optional-feature][role="switch"]':{count:6,size:{width:40,height:23}},
    '.feature-title':{count:6,title:true},'[data-feature-status]':{count:6,title:true}
  });
  const wording=extra=>panel('#email-template-pane','#rich-editor[contenteditable="true"]',{
    '#email-subject':one,'#restore-default':action,'#save-draft':action,'#publish':action,...extra
  });
  const branding=extra=>panel('#email-branding-pane','#company-name',{
    '#save-branding':action,'#choose-logo':action,'#brand-footer':one,...extra
  });
  const layout=layoutSuite({
    smtp:smtpState({'.setting-field':{title:true,direct:true},
      ...Object.fromEntries(['host','port','security','username','password','fromName','fromEmail','itSupportEmail']
        .map(name=>['[name="'+name+'"]',{count:1,size:{height:42},css:{borderTopWidth:'1px'}}]))}),
    'smtp-insecure':smtpState({'#smtp-insecure-warning [type="checkbox"]':one}),
    'smtp-no-auth':smtpState({'[name="password"]:disabled':one}),
    'smtp-invalid':smtpState({'[name="host"][aria-invalid="true"]':one,'[name="fromEmail"][aria-invalid="true"]':one,'.account-form-feedback':{...feedbackRule,count:2}}),
    'smtp-test':panel('#smtp-test-form','[name="recipient"]',{'[type="submit"]':{text:'Send Test Email'}}),
    hours:panel('#support-working-hours-form','[data-support-day]',{
      '[data-support-day]':{count:7},'[type="time"]':{count:14},'[type="submit"]':action}),
    dates:panel('#support-add-date-form','.caffoot-uk-date-text',{
      '.caffoot-uk-date-trigger':{reachable:true},'[name="reason"]':one,'[type="submit"]':action}),
    calendar:panel('.caffoot-uk-date-picker[role="dialog"]','.caffoot-uk-date-day:focus',{
      '.caffoot-uk-date-nav':{count:2,reachable:true},'.caffoot-uk-date-day[tabindex="0"]':{count:1,reachable:true}
    }),
    'date-invalid':panel('#support-add-date-form','.caffoot-uk-date-text[aria-invalid="true"]'),
    'category-invalid':panel('#support-add-category-form','[name="name"][aria-invalid="true"]',{
      '.account-form-feedback':feedbackRule,'[type="submit"]':action}),
    'rename-category':panel('.service-desk-settings dialog[open]','[name="name"]',{'[data-support-cancel]':action}),
    features:featureState,'features-rejected':featureState,
    template:wording({'#publish:disabled':one}),
    'template-error':wording({'#email-wording-validation':feedbackRule}),
    draft:wording({'#publish:enabled':one}),
    recipient:wording({'#test-email-address[aria-invalid="true"]':one,'#email-recipient-validation':feedbackRule}),
    branding:branding({'#brand-primary':one,'#brand-accent':one}),
    'logo-error':branding({'#email-branding-validation':feedbackRule,'#choose-logo[aria-invalid="true"]':one}),
    appearance:panel('[role="group"][aria-label="Appearance preference"]','[data-theme="system"]',{
      'button[data-theme]':{count:3,reachable:true}}),
    help:panel('.account-panel[data-section="help"]','[data-action="toggle-account-help"][aria-expanded="true"]'),
    about:panel('.account-panel[data-section="about"]','button',{button:{text:'Software Licences'}})
  });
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
  await page.getByRole('tab',{name:'Data & Backups',exact:true}).click();
  assert.ok(await page.getByText('Archive The Verified Data',{exact:true}).isVisible());
  for (const id of ['cmd-list','cmd-backup']) {
    const command=await page.locator('#'+id).textContent();
    await page.evaluate(()=>Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:async value=>{window.copiedBackupCommand=value;}}));
    await page.locator('[data-copy-id="'+id+'"]').click();
    assert.equal(await page.evaluate(()=>window.copiedBackupCommand),command);
  }
  await page.evaluate(()=>delete navigator.clipboard.writeText);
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
  await layout.measure(page,'smtp-test');
  await layout.measure(page,'smtp');
  const host=smtp.locator('[name="host"]'),sender=smtp.locator('[name="fromEmail"]');
  await host.clear();
  await sender.clear();
  const previousToast=await page.locator('#toast-message').textContent();
  await smtp.getByRole('button',{name:'Save Email Settings'}).click();
  await smtp.locator('.account-form-feedback').first().waitFor();
  await layout.measure(page,'smtp-invalid');
  assert.ok(await host.evaluate(field=>field===document.activeElement&&field.getAttribute('aria-invalid')==='true'));
  assert.equal(await smtp.locator('.account-form-feedback').count(),2);
  assert.equal(await sender.getAttribute('aria-invalid'),'true');
  const auth=smtp.locator('#smtp-auth'),authWasEnabled=await auth.isChecked();
  await smtp.locator('label.toggle:has(#smtp-auth) .toggle-slider').click();
  assert.equal(await host.getAttribute('aria-invalid'),'true');
  assert.equal(await sender.getAttribute('aria-invalid'),'true');
  assert.equal(await smtp.locator('.account-form-feedback').count(),2);
  await smtp.locator('label.toggle:has(#smtp-auth) .toggle-slider').click();
  assert.equal(await auth.isChecked(),authWasEnabled);
  assert.equal(await page.locator('#toast-message').textContent(),previousToast);
  await host.fill('mail.example.test');
  assert.equal(await smtp.locator('.account-form-feedback').count(),1);
  assert.equal(await sender.getAttribute('aria-invalid'),'true');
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
  await checkNativeSettings(session,layout);
  await page.locator('#support-categories-tab').click();
  const categoryForm=page.locator('[data-support-form="add-category"]');
  const categoryName=categoryForm.locator('[name="name"]');
  await categoryForm.getByRole('button',{name:'Add Category'}).click();
  await categoryForm.locator('.account-form-feedback').waitFor();
  await layout.measure(page,'category-invalid');
  assert.ok(await categoryName.evaluate(field=>field===document.activeElement&&field.getAttribute('aria-invalid')==='true'));
  await categoryName.fill('Fictional category');
  await page.route('**/api/settings/service-desk',route=>route.request().method()==='POST'
    ?route.fulfill({status:400,json:{error:'A category with this name already exists, including hidden categories.'}}):route.continue());
  await categoryForm.getByRole('button',{name:'Add Category'}).click();
  await categoryForm.locator('.account-form-feedback').filter({hasText:'A category with this name already exists'}).waitFor();
  await categoryName.clear();
  await categoryName.fill('Corrected category');
  const categoryError=categoryForm.locator('.account-form-feedback');
  assert.equal(await categoryError.count(),1, 'The server must revalidate category uniqueness.');
  await page.unroute('**/api/settings/service-desk');
  await observePendingValidation(page, new URL('/api/settings/service-desk', page.url()).href,
    () => categoryForm.getByRole('button',{name:'Add Category'}).click(), categoryError);
  await categoryError.waitFor({state:'detached'});
  await page.getByText('Category added.',{exact:true}).waitFor();
  await page.unroute('**/api/settings/service-desk');
  await page.locator('[data-support-action="rename-category"]').first().click();
  const rename = page.locator('.service-desk-settings dialog [name="name"]');
  await rename.fill('Unsaved category name');
  await layout.measure(page,'rename-category');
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
  await layout.measure(page,'features');
  page.once('dialog', dialog => dialog.dismiss());
  await devices.click();
  assert.ok(await devices.isChecked());
  assert.deepEqual(await state(page), before);
  // Let the earlier category validation notification expire before testing a separate save.
  const visibleErrorToast=page.locator('#toast[data-notification-type="error"]:not(.opacity-0)');
  await visibleErrorToast.waitFor({state:'detached'});
  await page.locator('#toast').evaluate(toast=>{
    const errors=[];
    const collect=()=>{
      if(toast.dataset.notificationType==='error'&&!toast.classList.contains('opacity-0')){
        errors.push(toast.querySelector('#toast-message').textContent);
      }
    };
    const observer=new MutationObserver(collect);
    observer.observe(toast,{attributes:true,attributeFilter:['class','data-notification-type'],
      childList:true,characterData:true,subtree:true});
    window.readFeatureSaveErrorNotifications=()=>{
      if(observer.takeRecords().length)collect();
      observer.disconnect();
      delete window.readFeatureSaveErrorNotifications;
      return errors;
    };
  });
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
  const featureFeedback=page.locator('#optional-feature-feedback');
  await featureFeedback.filter({hasText:'Fictional storage failure'}).waitFor();
  assert.equal(await featureFeedback.textContent(),'Fictional storage failure');
  assert.equal(await featureFeedback.evaluate(node=>node===document.activeElement),true);
  assert.equal(await visibleErrorToast.count(),0);
  await layout.measure(page,'features-rejected');
  assert.deepEqual(await state(page), before);
  assert.deepEqual(await page.evaluate(()=>window.readFeatureSaveErrorNotifications()),[],
    'Rejected feature save must not also show a global error notification');
  await page.unroute('**/api/settings/features');
  await page.locator('[data-action="select-settings-tab"][data-tab="email-templates"]').click();
  await page.locator('#email-subject').waitFor();
  await layout.measure(page,'template');
  assert.ok(await page.locator('#preview-email').isVisible());
  // Publishing is separate from editing and saving a draft; preview is not a save.
  const subject = page.locator('#email-subject');
  await subject.fill('{{fictional_unsupported_placeholder}}');
  await page.locator('#email-wording-validation').filter({hasText:'This template does not support one or more placeholders.'}).waitFor();
  await layout.measure(page,'template-error');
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
  await layout.measure(page,'draft');
  await page.locator('#publish').click();
  await page.waitForFunction(() => document.getElementById('editor-feedback').textContent.includes('Template published'));
  assert.ok(await page.locator('#publish').isDisabled());
  await page.locator('#send-test').click();
  await page.locator('#email-recipient-validation').waitFor();
  await layout.measure(page,'recipient');
  assert.ok(await page.locator('#test-email-address').evaluate(field=>field===document.activeElement&&field.getAttribute('aria-invalid')==='true'));
  await page.locator('#test-email-address').fill('recipient@example.test');
  assert.equal(await page.locator('#email-recipient-validation').count(),0);
  await page.locator('#email-branding-tab').click();
  const company=page.locator('#company-name'),savedCompany=await company.inputValue();
  await layout.measure(page,'branding');
  await company.clear();
  await page.locator('#save-branding').click();
  await page.locator('#email-branding-validation').filter({hasText:'Enter a Company Name of up to 80 characters.'}).waitFor();
  assert.ok(await company.evaluate(field=>field===document.activeElement&&field.getAttribute('aria-invalid')==='true'));
  await company.fill(savedCompany);
  assert.equal(await page.locator('#email-branding-validation').count(),0);
  await page.locator('#logo-upload').setInputFiles({name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('not an image')});
  await page.locator('#email-branding-validation').filter({hasText:'The selected logo is not a valid PNG or JPEG.'}).waitFor();
  await layout.measure(page,'logo-error');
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
  assert.ok(await page.getByRole('img',{name:'Profile Photo Preview',exact:true}).isVisible());
  assert.ok(await page.locator('#profile-photo-preview .profile-placeholder').isVisible());
  assert.equal(await page.locator('.account-hero, .account-avatar, .hero-right, .hero-small, .hero-strong, .avatar, .topavatar, .account-link, .identity-text').count(), 0);
  assert.equal(await page.locator('.hero-tags, .hero-tag, .future-grid, .future-card, .future-label, .future-icon').count(), 0);
  assert.equal(await page.locator('.preview-entry, .accent-line, .personal-demo-note, .sample-note, .bigmetric, .grid-compact, .muted-bullet, .account-inline, .email-top, .email-grid, .cmd, .import-flow, .mini-step, .statusline, .foot-note, .field-title, .toggle-row, .swatch-main, .swatch-line').count(), 0);
  assert.equal(await page.locator('.identity, .version, .copy, .arrow, .notice, .caption').count(), 0);
  const appearance = page.getByRole('group', {name: 'Appearance preference', exact: true});
  await layout.measure(page,'appearance');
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
  assert.equal(await topics.first().getAttribute('aria-expanded'),'true');
  assert.equal(await topics.nth(2).getAttribute('aria-expanded'),'false');
  await topics.nth(2).focus();
  await page.keyboard.press('Enter');
  assert.ok(await help.getByText(/Use Devices Dashboard to review your inventory/).isVisible());
  assert.equal(await topics.nth(2).getAttribute('aria-expanded'),'true');
  await layout.measure(page,'help');
  await topics.nth(2).press('Enter');
  assert.equal(await topics.nth(2).getAttribute('aria-expanded'),'false');
  await topics.nth(2).press('Enter');
  await topics.nth(7).click();
  assert.ok(await help.getByText(/Only the requester and authorised IT staff can see it/).isVisible());
  const links=await help.locator('a[href*="/blob/"]').evaluateAll(items=>items.map(link=>({href:link.href,target:link.target,rel:link.rel})));
  assert.ok(links.length>11);
  assert.ok(links.every(link=>/\/blob\/[0-9a-f]{40}\/docs\/how-tos\/features-and-instructions\/v2\.3\.4\//.test(link.href)&&link.target==='_blank'&&link.rel.includes('noopener')));
  await page.getByRole('tab',{name:'About',exact:true}).click();
  const about=page.locator('.account-panel[data-section="about"]');
  assert.ok(await about.getByText('Free, open-source, self-hosted IT management for small businesses and home labs.',{exact:true}).isVisible());
  assert.ok(await about.getByText('v2.3.4',{exact:true}).isVisible());
  assert.ok(await about.getByRole('button',{name:'Software Licences'}).isVisible());
  await layout.measure(page,'about');
  layout.finish();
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
  await page.route('**/api/settings/features',route=>route.request().method()==='GET'?route.abort('failed'):route.continue());
  await page.locator('[data-action="select-settings-tab"][data-tab="features"]').click();
  await page.getByText('Unable to load feature settings. Reload the page to try again.',{exact:true}).waitFor();
  await page.unroute('**/api/settings/features');
  await page.locator('[role="tab"][data-action="select-settings-tab"][data-tab="data"]').click();
  await page.locator('[data-action="select-settings-tab"][data-tab="features"]').click();
  await page.route('**/api/settings/lifecycle',route=>route.request().method()==='GET'?route.abort('failed'):route.continue());
  await page.locator('[data-action="open-lifecycle-settings"]').click();
  await page.getByText('Unable to open Lifecycle Settings. Try again.',{exact:true}).waitFor();
  await page.unroute('**/api/settings/lifecycle');
  await page.locator('#toast[data-notification-type="error"]:not(.opacity-0)').waitFor({state:'detached'});
  await page.locator('[data-action="open-lifecycle-settings"]').click();
  const lifecycle=extra=>panel('#lifecycle-settings-form','[name="warrantyDays"]',{
    '[data-type-name="Desktop"]':one,'[type="submit"]':action,...extra});
  const layout=layoutSuite({
    lifecycle:lifecycle({}),'lifecycle-invalid':lifecycle({'[name="warrantyDays"][aria-invalid="true"]':one}),
    'lifecycle-conflict':lifecycle({'[data-lifecycle-settings-feedback]':feedbackRule})
  });
  const form=page.locator('#lifecycle-settings-form');
  const warning=form.locator('[name="warrantyDays"]');
  const lifespan=form.locator('[data-type-name="Desktop"]');
  const feedback=form.locator('[data-lifecycle-settings-feedback]');
  const submit=form.getByRole('button',{name:'Save Settings'});
  assert.equal(await lifespan.getAttribute('aria-label'),'Workstation PC lifespan in years');
  await layout.measure(page,'lifecycle');
  const toast=await page.locator('#toast-message').textContent();
  const replacement=form.locator('[name="replacementDays"]');
  await warning.fill('3651');await replacement.fill('-1');await lifespan.fill('101');
  await submit.click();
  for(const field of [warning,replacement,lifespan])assert.equal(await field.getAttribute('aria-invalid'),'true');
  assert.ok(await warning.evaluate(el=>el===document.activeElement));
  await warning.fill('0');assert.equal(await warning.getAttribute('aria-invalid'),null);
  assert.equal(await replacement.getAttribute('aria-invalid'),'true');assert.equal(await lifespan.getAttribute('aria-invalid'),'true');
  await replacement.fill('0');await lifespan.fill('4');
  assert.equal(await form.locator('[aria-invalid="true"]').count(),0);
  await warning.fill('3651');
  await submit.click();
  assert.equal(await warning.getAttribute('aria-describedby'),'lifecycle-settings-feedback');
  assert.ok(await warning.evaluate(input=>input===document.activeElement));
  await layout.measure(page,'lifecycle-invalid');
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
  await layout.measure(page,'lifecycle-conflict');
  assert.equal(await form.locator('[aria-invalid]').count(),0);
  assert.equal(await lifespan.inputValue(),'4');
  await page.unroute(route);
  await submit.click();
  await form.waitFor({state:'hidden'});
  const saved=(await (await context.request.get(address+'/api/settings/lifecycle')).json()).lifecycle;
  layout.finish();
  assert.equal(saved.warrantyDays,0);
  assert.deepEqual(saved.types.find(type=>type.name==='Desktop'),{name:'Desktop',label:'Workstation PC',years:4,archived:false});
}

module.exports.runNative = () => run(checkNativeSettings).then(()=>run(checkEmailSettingsTabs));
module.exports.checkNativeSettings=checkNativeSettings;
module.exports.checkEmailSettingsTabs=checkEmailSettingsTabs;
module.exports.checkLifecycleSettings = checkLifecycleSettings;
async function checkSupportValidationConsumer({page,context,address,errors}){
 const before=(await(await context.request.get(address+'/api/settings/service-desk')).json()).serviceDesk;
 await page.evaluate(()=>switchTab('settings'));
 await page.locator('[data-action="select-settings-tab"][data-tab="service-desk"]').click();
 const form=page.locator('#support-working-hours-form');
 await form.locator('[name="enabled"]').first().waitFor();
 let writes=0;
 const observe=request=>{if(request.url()===address+'/api/settings/service-desk'&&request.method()==='POST')writes++;};
 page.on('request',observe);
 for(const theme of ['light','dark'])for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:950});
  await page.evaluate(theme=>{localStorage.setItem('caffoot_theme_preference',theme);caffootApplyTheme();},theme);
  const row=form.locator('[data-support-day]').first(),second=form.locator('[data-support-day]').nth(1);
  for(const day of [row,second]){
   await day.locator('[name="enabled"]').check();
   await day.locator('[name="start"]').fill('18:00');await day.locator('[name="end"]').fill('09:00');
  }
  await form.locator('[type="submit"]').click();
  const error=form.locator('.account-form-feedback');await error.first().waitFor();
  assert.equal(await error.count(),2);
  assert.equal(await page.locator('#toast[data-notification-type="error"]:not(.opacity-0)').count(),0,'Each invalid day has one associated message');
  for(const day of [row,second]){
   const end=day.locator('[name="end"]');
   assert.equal(await end.getAttribute('aria-invalid'),'true');
   assert.equal(await end.getAttribute('data-validation-invalid'),'');
   assert.ok(await end.evaluate(el=>document.getElementById(el.getAttribute('aria-describedby'))?.previousElementSibling===el.closest('[data-support-day]')));
  }
  assert.ok(await row.locator('[name="end"]').evaluate(el=>el===document.activeElement));
  const appearance=await error.evaluateAll(nodes=>nodes.map(node=>({marked:node.hasAttribute('data-validation-message'),colour:getComputedStyle(node).color,visible:node.getClientRects().length>0})));
  assert.ok(appearance.every(item=>item.marked&&item.visible&&item.colour===(theme==='dark'?'rgb(254, 205, 211)':'rgb(165, 38, 38)')));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await row.locator('[name="end"]').fill('19:00');
  assert.equal(await error.count(),1);
  assert.equal(await row.locator('[name="end"]').getAttribute('aria-invalid'),null);
  assert.equal(await second.locator('[name="end"]').getAttribute('aria-invalid'),'true');
  await second.locator('[name="enabled"]').uncheck();
  assert.equal(await error.count(),0);
  assert.equal(await second.locator('[name="end"]').getAttribute('aria-invalid'),null);
  assert.equal(writes,0);
  assert.deepEqual(errors,[],'Correcting a rejected working-hours row must not throw');
  assert.deepEqual((await(await context.request.get(address+'/api/settings/service-desk')).json()).serviceDesk,before,'Validation correction must not save settings');
  await row.locator('[name="end"]').fill('00:00');
  await form.locator('[type="submit"]').click();await error.waitFor();
  await form.locator('[type="reset"]').click();assert.equal(await error.count(),0);
  assert.equal(writes,0);
  console.log('Shared working-hours validation consumer passed: '+theme+' '+width+' px');
 }
 page.off('request',observe);
}
module.exports.checkSupportValidationConsumer=checkSupportValidationConsumer;

// Review an older calendar/category confirmation while real authorised writes intervene.
async function checkSupportReviewedConfirmations({page,context,address,python,tmp}){
 const path='/api/settings/service-desk';
 const session=await(await context.request.get(address+'/api/session')).json();
 const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
 const read=async()=> (await(await context.request.get(address+path)).json()).serviceDesk;
 const post=async(data,status=200)=>{
  const result=await context.request.post(address+path,{headers,data});
  assert.equal(result.status(),status,await result.text());
  return (await result.json()).serviceDesk;
 };
 const dump=()=>python('import sqlite3,sys; print(chr(10).join(sqlite3.connect(sys.argv[1]).iterdump()))',[tmp+'/inventory.sqlite3']);
 const dialog=page.locator('.support-settings-dialog');
 const feedback=dialog.locator('[data-support-confirm-error]');
 const refresh=dialog.getByRole('button',{name:'Refresh Current Details',exact:true});
 const confirm=dialog.locator('[data-support-confirm-button]');
 const hours=page.locator('#support-working-hours-form [data-support-day]').first().locator('[name="end"]');
 const dateText=page.locator('#support-add-date-form .caffoot-uk-date-text');
 const reason=page.locator('#support-add-date-form [name="reason"]');
 const categoryDraft=page.locator('#support-add-category-form [name="name"]');
 const openSettings=async()=>{
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>switchTab('settings'));
  await page.locator('[data-action="select-settings-tab"][data-tab="service-desk"]').click();
  await hours.waitFor();
 };
 const reject=async()=>{
  const before=dump(),pending=page.waitForResponse(response=>response.url()===address+path&&response.request().method()==='POST');
  await confirm.press('Enter');
  assert.equal((await pending).status(),409);
  await refresh.waitFor();
  assert.equal(dump(),before);
  assert.ok(await feedback.evaluate(el=>el===document.activeElement));
  assert.ok(await confirm.isDisabled());
  const bounds=await refresh.evaluate(el=>{const b=el.getBoundingClientRect();return {left:b.left,right:b.right,width:innerWidth,height:b.height};});
  assert.ok(bounds.left>=0&&bounds.right<=bounds.width&&bounds.height>=(bounds.width<=700?44:40),JSON.stringify(bounds));
  const layout=await dialog.evaluate(el=>{
   const description=el.querySelector('[data-support-confirm-description]'),feedback=el.querySelector('[data-support-confirm-error]');
   const luminance=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>v/255)
    .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
   const colours=[luminance(getComputedStyle(feedback).color),luminance(getComputedStyle(el).backgroundColor)].sort((a,b)=>b-a);
   return {fits:el.scrollWidth<=el.clientWidth+1&&description.scrollWidth<=description.clientWidth+1,contrast:(colours[0]+.05)/(colours[1]+.05)};
  });
  assert.ok(layout.fits&&layout.contrast>=4.5,JSON.stringify(layout));
 };
 const reviewCurrent=async target=>{
  await refresh.press('Enter');await dialog.waitFor({state:'hidden'});
  await target.waitFor();
  assert.ok(await target.evaluate(el=>el===document.activeElement));
 };
 const assertDrafts=async()=>{
  assert.equal(await hours.inputValue(),'18:00');
  assert.equal(await dateText.inputValue(),'21/02/2027');
  assert.equal(await reason.inputValue(),'Fictional unsaved reason');
  assert.equal(await categoryDraft.inputValue(),'Fictional unsaved category');
 };
 let index=0;
 for(const theme of ['light','dark'])for(const width of [1440,390,320]){
  index++;
  const day='2027-01-'+String(index).padStart(2,'0'),originalName='Fictional review '+index+(width===320?' '+ 'X'.repeat(57):'');
  const originalReason='Original closure'+(width===320?' '+ 'X'.repeat(80):'');
  const replacementReason='Replacement closure'+(width===320?' '+ 'Y'.repeat(75):'');
  let current=await post({action:'add-date',date:day,reason:originalReason});
  if(index===1)current=await post({action:'add-date',date:'2027-01-20',reason:'Fictional additional closure'});
  current=await post({action:'add-category',name:originalName});
  const id=current.categories.find(item=>item.name===originalName).id;
  await page.setViewportSize({width,height:950});
  await page.evaluate(theme=>caffootSetTheme(theme),theme);
  await openSettings();
  await page.locator('#support-hours-tab').click();await hours.fill('18:00');
  await page.locator('#support-categories-tab').click();await categoryDraft.fill('Fictional unsaved category');
  await page.locator('#support-dates-tab').click();
  await dateText.fill('21/02/2027');await dateText.press('Tab');await reason.fill('Fictional unsaved reason');
  const remove=page.locator('[data-support-action="remove-date"][data-date="'+day+'"]');
  // The older request shape cannot bypass the review requirement.
  const before=dump();
  await post({action:'remove-date',date:day},400);
  await post({action:'hide-category',id},400);
  await post({action:'restore-category',id},400);
  assert.equal(dump(),before);
  await remove.press('Enter');await dialog.waitFor();
  assert.match(await dialog.locator('[data-support-confirm-description]').innerText(),/Original closure/);
  await post({action:'remove-date',date:day,calendarRevision:current.calendarRevision});
  current=await post({action:'add-date',date:day,reason:replacementReason});
  const newHours=structuredClone(current.workingHours);
  newHours[0].end=newHours[0].end==='16:30'?'16:45':'16:30';
  current=await post({action:'working-hours',calendarRevision:current.calendarRevision,workingHours:newHours});
  await reject();
  assert.equal((await read()).excludedDates.find(entry=>entry.date===day).reason,replacementReason);
  await assertDrafts();
  if(index===1){
   if(process.env.CAFFOOT_VALIDATION_SCREENSHOTS)
    await dialog.screenshot({animations:'disabled',path:process.env.CAFFOOT_VALIDATION_SCREENSHOTS+'/service-desk-excluded-date-conflict-desktop-light.png'});
   // Cancelling does not apply the requested removal or discard unrelated drafts.
   await dialog.getByRole('button',{name:'Cancel',exact:true}).press('Enter');
   await dialog.waitFor({state:'hidden'});await assertDrafts();
   await remove.press('Enter');await dialog.waitFor();await reject();
   await page.route('**/api/settings/service-desk',route=>route.request().method()==='GET'
     ?route.fulfill({status:503,json:{error:'Fictional refresh unavailable'}}):route.continue());
   await refresh.press('Enter');
   await feedback.filter({hasText:'Fictional refresh unavailable'}).waitFor();
   assert.ok(await dialog.isVisible());assert.ok(await confirm.isDisabled());assert.ok(await refresh.evaluate(el=>el===document.activeElement));
   await assertDrafts();await page.unroute('**/api/settings/service-desk');
   await checkControlAppearance(page,{'Refresh Current Details':refresh},'service-desk-date-conflict',
     dialog.getByRole('button',{name:'Cancel',exact:true}));
  }
  await reviewCurrent(remove);await assertDrafts();
  await remove.press('Enter');await dialog.waitFor();
  assert.match(await dialog.locator('[data-support-confirm-description]').innerText(),/Replacement closure/);
  await confirm.press('Enter');await dialog.waitFor({state:'hidden'});
  assert.equal((await read()).excludedDates.some(entry=>entry.date===day),false);
  await assertDrafts();
  if(index===1){
   const removedRow=page.locator('[data-support-action="remove-date"][data-date="2027-01-20"]');
   await removedRow.press('Enter');await dialog.waitFor();
   const reviewed=await read();
   await post({action:'remove-date',date:'2027-01-20',calendarRevision:reviewed.calendarRevision});
   await reject();await reviewCurrent(dateText);
   assert.equal(await removedRow.count(),0);await assertDrafts();
  }
  // Refreshing the date must not silently rebase a dirty working-hours form.
  await page.locator('#support-hours-tab').click();
  const hoursBefore=dump(),hoursResponse=page.waitForResponse(response=>response.url()===address+path&&response.request().method()==='POST');
  await page.locator('#support-working-hours-form [type="submit"]').press('Enter');
  assert.equal((await hoursResponse).status(),409);
  assert.equal(dump(),hoursBefore);assert.equal(await hours.inputValue(),'18:00');
  await page.locator('#support-working-hours-form [type="reset"]').press('Enter');
  assert.equal(await hours.inputValue(),newHours[0].end);
  await page.locator('#support-categories-tab').click();
  const hide=page.locator('[data-support-action="hide-category"][data-id="'+id+'"]'),restore=page.locator('[data-support-action="restore-category"][data-id="'+id+'"]');
  await hide.press('Enter');await dialog.waitFor();
  assert.match(await dialog.locator('[data-support-confirm-description]').innerText(),new RegExp(originalName));
  await post({action:'rename-category',id,previousName:originalName,name:originalName+' newer'});
  await reject();
  assert.equal(Boolean((await read()).categories.find(category=>category.id===id).hidden),false);
  if(index===1&&process.env.CAFFOOT_VALIDATION_SCREENSHOTS)
   await dialog.screenshot({animations:'disabled',path:process.env.CAFFOOT_VALIDATION_SCREENSHOTS+'/service-desk-category-conflict-desktop-light.png'});
  await reviewCurrent(hide);
  assert.equal(await categoryDraft.inputValue(),'Fictional unsaved category');
  await hide.press('Enter');await dialog.waitFor();
  assert.match(await dialog.locator('[data-support-confirm-description]').innerText(),/newer/);
  await confirm.press('Enter');await dialog.waitFor({state:'hidden'});
  assert.equal(Boolean((await read()).categories.find(category=>category.id===id).hidden),true);
  await restore.press('Enter');await dialog.waitFor();
  await post({action:'rename-category',id,previousName:originalName+' newer',name:originalName+' final'});
  await reject();
  assert.equal(Boolean((await read()).categories.find(category=>category.id===id).hidden),true);
  await reviewCurrent(restore);
  await restore.press('Enter');await dialog.waitFor();
  assert.match(await dialog.locator('[data-support-confirm-description]').innerText(),/final/);
  await confirm.press('Enter');await dialog.waitFor({state:'hidden'});
  assert.equal(Boolean((await read()).categories.find(category=>category.id===id).hidden),false);
  assert.equal(await categoryDraft.inputValue(),'Fictional unsaved category');
  assert.equal(await reason.inputValue(),'Fictional unsaved reason');
  console.log('Service Desk reviewed Remove/Hide/Restore passed: '+theme+' '+width+' px');
 }
}
module.exports.checkSupportReviewedConfirmations=checkSupportReviewedConfirmations;

if (require.main === module) run(checkEmailSettingsTabs).then(()=>run(checkSettings)).then(()=>run(checkLifecycleSettings))
  .then(()=>run(checkSupportValidationConsumer)).then(()=>run(checkSupportReviewedConfirmations))
  .catch(error => {console.error(error); process.exitCode = 1;});
