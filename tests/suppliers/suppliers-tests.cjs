// Check Supplier form cancellation, safe labels and saved directory navigation.
const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');
const {layoutSuite,checkAlignedFields} = require('../fixtures/ui-layout.cjs');

async function checkSuppliers({page, context, address}) {
  const supplierFixture = (title, action, extra, measured = false) => ({
    root:'#modal-content:has(> [data-supplier-dialog])',required:'form[data-supplier-form]',
    role:'administrator Supplier editor',
    source:'interface/suppliers.js:576-590,695-724; interface/styles/suppliers.css:75-102; interface/styles/components.css aligned-record and mobile action rules',
    cap:1030,...(measured ? {gutter:16} : {}),
    rules:width => ({
      '[data-supplier-dialog]':{count:1,bounded:true},
      '.assignment-modal-head h2':{count:1,text:title},
      '.stock-form-actions > button[type="submit"]':{count:1,text:action,...(width<=700?{min:{height:44}}:{})},
      '.stock-form-actions > button[data-action="close-modal"]':{count:1,text:'Cancel',...(width<=700?{min:{height:44}}:{})},
      ...extra
    })
  });
  const layout=layoutSuite({
    edit:supplierFixture('Edit Supplier Details','Save Supplier',{'#supplier-name':{count:1}}),
    location:supplierFixture('Add Location','Add Location',{'#supplier-name':{count:1}}),
    contact:supplierFixture('Add Contact','Add Contact',{'#supplier-name':{count:1}}),
    note:supplierFixture('Add Supplier Note','Save Note',{'#supplier-note':{count:1}}),
    archive:supplierFixture('Archive Supplier?','Archive Supplier',{}),
    reactivate:supplierFixture('Reactivate Supplier?','Reactivate Supplier',{}),
    issue:supplierFixture('Add Supplier Issue','Add Issue',{'#supplier-issue-title':{count:1}}),
    'issue-invalid':supplierFixture('Add Supplier Issue','Add Issue',{
      '#supplier-issue-description:focus':{count:1},'#supplier-field-error':{count:1,contrast:true}
    }),
    'issue-edit':supplierFixture('Supplier Issue Details','Save Issue Changes',{'#supplier-issue-status':{count:1}}),
    'issue-category':supplierFixture('Add Category','Add Category',{'#supplier-name':{count:1}}),
    assignment:supplierFixture('Assign Supplier','Confirm Assignment',{'[role="combobox"]':{count:1}}),
    'supplier-add':supplierFixture('Add Supplier','Add Supplier',{
      '.staff-fields':{count:2,css:{rowGap:'17px',columnGap:'16px'}},
      '.record-form-field':{count:7,css:{rowGap:'7px'}},
      '.record-form-field > label':{count:7,css:{fontSize:'11px',fontWeight:'750',lineHeight:'16px'}},
      ...Object.fromEntries(['name','website','address','city','postcode','country'].map(name=>['#supplier-'+name,{count:1,size:{height:42}}])),
      '#supplier-description':{count:1,min:{height:88}},
      '.supplier-form-section':{count:3,css:{marginTop:'22px',borderTopWidth:'1px',borderTopLeftRadius:'10px'}},
      '[data-supplier-contact-entry]':{count:0}
    },true),
    'supplier-name-error':supplierFixture('Add Supplier','Add Supplier',{
      '#supplier-name':{count:1},'#supplier-field-error':{count:1}
    }),
    'supplier-add-contacts':supplierFixture('Add Supplier','Add Supplier',{
      '#supplier-name':{count:1},
      '[data-supplier-contact-entry] input[name$="-name"]':{count:3},
      '#supplier-contact-entries':{siblings:{selector:':scope > [data-supplier-contact-entry]',count:3,column:17,row:17}},
      '[data-supplier-contact-entry]':{count:3,siblings:{selector:':scope > .supplier-row,:scope > .staff-fields',column:0,row:0}},
      '[data-supplier-contact-entry] .staff-fields':{siblings:{selector:':scope > div',column:16,row:17}},
      '[data-supplier-contact-entry] input':{size:{height:42}},
      '[data-supplier-contact-entry] .record-form-field':{fieldGap:7},
      '[data-supplier-contact-entry] [data-supplier-action="remove-entry"]':{count:3,size:{height:40},reachable:true}
    }),
    'supplier-contact-error':supplierFixture('Add Supplier','Add Supplier',{
      '[data-supplier-contact-entry]':{count:3},'#supplier-field-error':{count:1}
    })
  });
  const session = await (await context.request.get(address + '/api/session')).json();
  const response = await context.request.post(address + '/api/settings/features', {
    headers: {Origin: address, 'X-CSRF-Token': session.csrf_token}, data: {feature: 'suppliers', enabled: true}});
  assert.equal(response.status(), 200, await response.text());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('suppliers'));
  await page.locator('[data-supplier-action="supplier-form"]').first().click();
  const initialForm=page.locator('[data-supplier-form]');
  await initialForm.waitFor();
  await layout.measure(page,'supplier-add');
  const locality=[['#supplier-city','#supplier-postcode','#supplier-country']];
  await checkAlignedFields(page,locality);
  assert.ok(await page.locator('.supplier-address-locality').evaluate(row=>{
    const [city,postcode,country]=[...row.querySelectorAll('input')].map(input=>input.getBoundingClientRect().width);
    return city>country && country>postcode;
  }));
  await initialForm.locator('#supplier-website').fill('bad');
  await initialForm.locator('button[type="submit"]').click();
  assert.equal(await initialForm.locator('#supplier-website').getAttribute('aria-invalid'),'true');
  assert.equal(await initialForm.locator('#supplier-name').getAttribute('aria-invalid'),'true');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'supplier-name');
  await initialForm.locator('#supplier-name').fill('   ');
  assert.equal(await initialForm.locator('#supplier-name').getAttribute('aria-invalid'),'true');
  await initialForm.locator('#supplier-website').fill('');
  assert.equal(await initialForm.locator('#supplier-website').getAttribute('aria-invalid'),null);
  assert.match(await initialForm.locator('#supplier-field-error').innerText(),/Supplier Name/);
  await initialForm.locator('#supplier-name').focus();
  await layout.measure(page,'supplier-name-error');
  await page.locator('#supplier-name').fill('Cancelled supplier');
  await page.locator('[data-supplier-form] [data-action="close-modal"]').click();
  await page.locator('#discard-dialog [data-action="discard-device-form-changes"]').click();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  assert.equal((await (await context.request.get(address + '/api/suppliers')).json()).suppliers.length, 0);
  await page.locator('[data-supplier-action="supplier-form"]').first().click();
  await page.locator('#supplier-name').fill('Fictional <img src=x> Supplier');
  await page.locator('#supplier-website').fill('https://example.test');
  assert.equal(await page.locator('[data-supplier-contact-entry]').count(),0);
  assert.equal(await page.locator('#supplier-country').inputValue(),'United Kingdom');
  await page.locator('[data-supplier-form] button[type="submit"]').click();
  await page.getByRole('heading', {name: 'Fictional <img src=x> Supplier', exact: true}).waitFor();
  assert.equal(await page.locator('#main-content img[src="x"]').count(), 0);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('suppliers'));
  await page.locator('#supplier-directory-rows').getByText('Fictional <img src=x> Supplier', {exact: true}).waitFor();
  assert.equal(await page.locator('#supplier-result-count').innerText(),'Showing 1 of 1 supplier');
  const search = page.locator('#supplier-search');
  await search.fill('No matching fictional name');
  assert.equal(await page.locator('#supplier-result-count').innerText(),'Showing 0 of 1 supplier');
  await search.clear();
  const name = 'Fictional <img src=x> Supplier';
  await page.locator('#supplier-directory-rows tr').filter({hasText: name}).getByRole('button', {name: 'View', exact: true}).click();
  const heading = page.locator("#main-content .section-heading:has(h2:text-is('Supplier Overview'))");
  await heading.waitFor({state:'visible'});
  const website = page.getByRole('link', {name: 'https://example.test', exact: true});
  await website.waitFor({state:'visible'});
  assert.equal(await website.getAttribute('href'), 'https://example.test/');
  assert.equal(await page.getByRole('button',{name:'Edit Supplier Details',exact:true}).count(),1);
  assert.deepEqual(await heading.evaluate(el => [getComputedStyle(el.querySelector('h2')).fontSize, getComputedStyle(el.querySelector('p')).fontSize, getComputedStyle(el).gap, getComputedStyle(el).marginBottom]), ['18px', '13px', '12px', '15px']);
  assert.equal(await page.locator('#main-content .group-title').count(), 0);
  const supplier = (await (await context.request.get(address + '/api/suppliers')).json()).suppliers.find(item => item.name === name);
  // Archive and reactivate the same record, rather than creating another supplier.
  const dialog = page.locator('[data-supplier-dialog]');
  async function inspectDraft(name,id) {
    await page.getByRole('button',{name,exact:true}).click();
    await dialog.locator('form').waitFor();
    await layout.measure(page,id);
    if(['edit','location'].includes(id)) await checkAlignedFields(page,locality);
    await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
    await dialog.locator('form').waitFor({state:'detached'});
  }
  await inspectDraft('Edit Supplier Details','edit');
  await page.locator('#supplier-tab-locations').click();
  await inspectDraft('Add Location','location');
  await page.locator('#supplier-tab-contacts').click();
  await inspectDraft('Add Contact','contact');
  await page.locator('#supplier-tab-overview').click();
  await page.getByRole('button', {name: 'Archive', exact: true}).click();
  await layout.measure(page,'archive');
  await dialog.getByRole('button', {name: 'Archive Supplier', exact: true}).click();
  await page.getByRole('button', {name: 'Reactivate', exact: true}).waitFor();
  await page.getByRole('button', {name: 'Reactivate', exact: true}).click();
  await layout.measure(page,'reactivate');
  await dialog.getByRole('button', {name: 'Reactivate Supplier', exact: true}).click();
  await page.getByRole('button', {name: 'Archive', exact: true}).waitFor();
  // Supplier issue status drives the live purchasing dashboard and its filtered list.
  await page.getByRole('tab', {name: 'Notes & Issues', exact: true}).click();
  await inspectDraft('Add Supplier Note','note');
  await page.getByRole('button', {name: 'Issues', exact: true}).click();
  await page.getByRole('button',{name:'Manage Issue Categories',exact:true}).click();
  await inspectDraft('Add Category','issue-category');
  if(await dialog.isVisible())await dialog.getByRole('button',{name:'Close',exact:true}).click();
  await page.getByRole('button', {name: 'Add Issue', exact: true}).click();
  await dialog.getByLabel('Issue Title').fill('Fictional delivery problem');
  await layout.measure(page,'issue');
  await dialog.getByRole('button', {name: 'Add Issue', exact: true}).click();
  assert.match(await dialog.locator('#supplier-field-error').innerText(),/Description/);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'supplier-issue-description');
  await layout.measure(page,'issue-invalid');
  await dialog.getByLabel('Description').fill('Delivery was incomplete.');
  await dialog.getByRole('button', {name: 'Add Issue', exact: true}).click();
  const issue = page.getByRole('button', {name: 'Fictional delivery problem', exact: true});
  await issue.waitFor();
  for(const fail of [false,true]){
    let release,started,done;const held=new Promise(r=>release=r),seen=new Promise(r=>started=r),finished=new Promise(r=>done=r);
    const route='**/api/suppliers/*/issues/*';
    await page.route(route,async request=>{
      const response=await request.fetch();assert.equal(response.status(),200);started();await held;
      if(fail)await request.abort('failed');else await request.fulfill({response});done();
    });
    await issue.click();await seen;
    await page.getByRole('button',{name:'Add Issue',exact:true}).click();
    await dialog.getByLabel('Issue Title').fill('Fictional New Issue Draft');
    await dialog.getByLabel('Issue Title').focus();
    release();await finished;await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert.equal(await dialog.getByLabel('Issue Title').inputValue(),'Fictional New Issue Draft');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'supplier-issue-title');
    await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
    await page.getByRole('button',{name:'Discard Changes',exact:true}).click();
    await dialog.waitFor({state:'detached'});await page.unroute(route);
  }
  await issue.click();
  await dialog.getByLabel('Issue Status').selectOption('In Progress');
  await dialog.getByLabel('New Dated Update').fill('Supplier is arranging the remaining equipment.');
  await layout.measure(page,'issue-edit');
  await dialog.getByRole('button', {name: 'Save Issue Changes', exact: true}).click();
  const row = page.locator('#supplier-issue-rows tr').filter({hasText: 'Fictional delivery problem'});
  await row.getByText('In Progress', {exact: true}).waitFor();
  await page.evaluate(() => switchTab('purchasing'));
  const dashboard = page.locator('.purchasing-dashboard');
  await dashboard.waitFor();
  assert.deepEqual(await dashboard.locator('.db-metric strong').allTextContents(), ['1', '1', '0', '1']);
  await dashboard.getByRole('button', {name: /Issues In Progress/}).click();
  await page.getByLabel('Filter Issues By Status').waitFor();
  assert.equal(await page.getByLabel('Filter Issues By Status').inputValue(), 'In Progress');
  await issue.click();
  await dialog.getByText('Supplier is arranging the remaining equipment.', {exact: true}).waitFor();
  await dialog.getByLabel('Issue Status').selectOption('Closed');
  await dialog.getByRole('button', {name: 'Save Issue Changes', exact: true}).click();
  await page.getByText('No Issues Match These Filters', {exact: true}).waitFor();
  await page.getByRole('button', {name: 'Back To Purchasing Dashboard', exact: true}).click();
  await dashboard.waitFor();
  assert.deepEqual(await dashboard.locator('.db-metric strong').allTextContents(), ['1', '1', '0', '0']);
  const allIssues=dashboard.getByRole('button',{name:'View All Supplier Issues',exact:true});
  assert.equal(await allIssues.count(),1);
  await allIssues.click();
  assert.equal(await page.getByLabel('Filter Issues By Status').inputValue(),'');
  await page.getByText('Fictional delivery problem',{exact:true}).waitFor();
  // Assign an existing Device through the current inventory selection controls.
  const deviceId = 'supplier-browser-device';
  const savedDevice = await context.request.post(address + '/api/devices/create', {
    headers: {Origin: address, 'X-CSRF-Token': session.csrf_token},
    data: {record: {id: deviceId, name: 'Fictional Purchasing Laptop', type: 'Laptop', status: 'Active',
      primaryIp: '', typeDetails: {}, mountType: 'Not Applicable'}}});
  assert.equal(savedDevice.status(), 200, await savedDevice.text());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => {activeDeviceDetailsTab = 'inventory'; switchTab('devices');});
  const selected = page.getByRole('checkbox', {name: 'Select Fictional Purchasing Laptop', exact: true});
  await page.setViewportSize({width:320,height:844});
  const assign=page.getByRole('button',{name:'Assign Supplier',exact:true});
  assert.ok(await assign.isDisabled());
  await selected.check();
  assert.ok(await assign.isEnabled());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await assign.click();
  await dialog.getByRole('combobox', {name: 'Supplier'}).fill('Fictional');
  await dialog.getByRole('option', {name, exact: true}).click();
  await layout.measure(page,'assignment');
  const assigned = page.waitForResponse(r => r.url() === address + '/api/suppliers/assign/devices' && r.request().method() === 'POST');
  await dialog.getByRole('button', {name: 'Confirm Assignment', exact: true}).click();
  const result = await assigned;
  assert.equal(result.status(), 200, await result.text());
  assert.equal((await result.json()).updated, 1);
  const inventory = await (await context.request.get(address + '/api/inventory/state')).json();
  assert.equal(inventory.deviceSuppliers[deviceId].id, supplier.id);
  await page.setViewportSize({width:1440,height:950});
  // An impact review belongs to its own opening, not a newer Supplier edit.
  await page.evaluate(()=>switchTab('suppliers'));
  await page.locator('#supplier-directory-rows tr').filter({hasText:name}).getByRole('button',{name:'View',exact:true}).click();
  const disable=page.locator('[data-supplier-action="supplier.disable"]');
  await disable.waitFor();
  let releaseImpact,startedImpact,doneImpact;const holdImpact=new Promise(r=>releaseImpact=r),seenImpact=new Promise(r=>startedImpact=r),finishedImpact=new Promise(r=>doneImpact=r);
  const impactRoute='**/api/suppliers/*/impact';
  await page.route(impactRoute,async route=>{const response=await route.fetch();assert.equal(response.status(),200);startedImpact();await holdImpact;await route.fulfill({response});doneImpact();});
  await disable.click();await seenImpact;
  await page.getByRole('button',{name:'Edit Supplier Details',exact:true}).click();
  await dialog.locator('#supplier-name').fill('Fictional Unsaved Supplier Name');await dialog.locator('#supplier-name').focus();
  releaseImpact();await finishedImpact;await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  assert.equal(await dialog.locator('#supplier-name').inputValue(),'Fictional Unsaved Supplier Name');assert.equal(await page.evaluate(()=>document.activeElement.id),'supplier-name');
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await page.getByRole('button',{name:'Discard Changes',exact:true}).click();
  await dialog.waitFor({state:'detached'});await page.unroute(impactRoute);
  await page.evaluate(()=>{switchTab('devices');openDeviceModal();});
  const addSupplier=page.getByRole('button',{name:'+ Add Supplier',exact:true});
  await addSupplier.waitFor();
  let releaseAdd,startedAdd,doneAdd;const holdAdd=new Promise(r=>releaseAdd=r),seenAdd=new Promise(r=>startedAdd=r),finishedAdd=new Promise(r=>doneAdd=r);
  await page.route('**/api/suppliers',async route=>{const response=await route.fetch();assert.equal(response.status(),200);startedAdd();await holdAdd;await route.fulfill({response});doneAdd();});
  await addSupplier.click();await seenAdd;await page.keyboard.press('Escape');await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.evaluate(()=>openDeviceModal());await page.locator('#dev-name').fill('Fictional New Supplier Device Draft');await page.locator('#dev-name').focus();
  releaseAdd();await finishedAdd;await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  assert.equal(await page.locator('#dev-name').inputValue(),'Fictional New Supplier Device Draft');assert.equal(await page.evaluate(()=>document.activeElement.id),'dev-name');
  await page.evaluate(()=>closeModal(true));await page.unroute('**/api/suppliers');
  await page.evaluate(()=>switchTab('suppliers'));
  await page.locator('[data-supplier-action="supplier-form"]').first().click();
  await page.locator('#supplier-name').fill('Fictional Contacts Supplier');
  const addContact=dialog.getByRole('button',{name:'Add Contact',exact:true});
  const entries=dialog.locator('[data-supplier-contact-entry]');
  for(const contact of ['First Fictional Contact','Discard This Contact','Second Fictional Contact']){
    await addContact.click();
    await entries.last().getByLabel('Contact Name').fill(contact);
  }
  await entries.nth(1).getByRole('button',{name:'Remove',exact:true}).click();
  await addContact.click();
  await entries.last().getByLabel('Contact Name').fill('Third Fictional Contact');
  assert.equal(await entries.evaluateAll(cards=>new Set(cards.map(card=>card.dataset.prefix)).size),3);
  await layout.measure(page,'supplier-add-contacts');
  const email=entries.last().getByLabel('Email Addresses');
  await email.fill('invalid@');
  await dialog.getByRole('button',{name:'Add Supplier',exact:true}).click();
  const invalidEmail=dialog.locator('#supplier-field-error');
  await invalidEmail.waitFor();
  assert.match(await invalidEmail.innerText(),/valid email address/);
  assert.equal(await email.getAttribute('aria-describedby'),'supplier-field-error');
  assert.ok(await email.evaluate(input=>input===document.activeElement));
  await layout.measure(page,'supplier-contact-error');
  await email.fill('fictional@example.test');
  await dialog.getByRole('button',{name:'Add Supplier',exact:true}).click();
  await page.getByRole('heading',{name:'Fictional Contacts Supplier',exact:true}).waitFor();
  await page.getByRole('tab',{name:'Contacts',exact:true}).click();
  for(const contact of ['First Fictional Contact','Second Fictional Contact','Third Fictional Contact'])
    assert.ok(await page.getByRole('button',{name:contact,exact:true}).isVisible());
  layout.finish();
}

// Supplier creation keeps the actual parent nodes and remains non-dismissible
// while its write is pending. Check the existing safeguard with a real reply.
async function checkSupplierChildSave({page,context,address}){
  const session=await (await context.request.get(address+'/api/session')).json();
  const enabled=await context.request.post(address+'/api/settings/features',{headers:{Origin:address,'X-CSRF-Token':session.csrf_token},data:{feature:'suppliers',enabled:true}});
  assert.equal(enabled.status(),200,await enabled.text());
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>{switchTab('devices');openDeviceModal('visual-device-2');});
  const parent=page.locator('#device-editor-form');
  await parent.waitFor();
  await page.locator('#dev-name').fill('Unsaved Supplier parent');
  const proof=await parent.evaluate(f=>{window.supplierParent=f;return f.editReservation.reservationId;});
  await page.getByRole('button',{name:'+ Add Supplier',exact:true}).click();
  const child=page.locator('form[data-supplier-form]');
  await child.locator('#supplier-name').fill('Fictional Held Supplier');
  let release,seen,requests=0;const gate=new Promise(r=>release=r),started=new Promise(r=>seen=r);
  const handler=async route=>{
    if(route.request().method()!=='POST'){await route.continue();return;}
    requests++;const response=await route.fetch();assert.equal(response.status(),200,await response.text());
    seen();await gate;await route.fulfill({response});
  };
  await page.route('**/api/suppliers',handler);
  await child.getByRole('button',{name:'Add Supplier',exact:true}).click();await started;
  await page.keyboard.press('Escape');assert.ok(await child.isVisible());
  assert.equal(await child.getAttribute('data-saving'),'true');
  release();await parent.waitFor();
  assert.equal(await page.locator('#dev-name').inputValue(),'Unsaved Supplier parent');
  assert.ok(await parent.evaluate(f=>f===window.supplierParent));
  assert.equal(await parent.evaluate(f=>f.editReservation.reservationId),proof);
  assert.equal(requests,1);
  await page.unroute('**/api/suppliers',handler);
  await page.evaluate(()=>closeModal(true));
  console.log('Protected held Supplier child save retained actual parent form and exact grant.');
}
if (require.main === module) run(checkSuppliers).then(()=>run(checkSupplierChildSave)).catch(error => {console.error(error); process.exitCode = 1;});

module.exports.checkSupplierChildSave=checkSupplierChildSave;
