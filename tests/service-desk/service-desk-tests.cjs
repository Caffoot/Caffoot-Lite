// Check ticket form rendering, safe text and keyboard navigation in the real workspace.
const {checkAlignedFields} = require('../fixtures/ui-layout.cjs');
const assert = require('node:assert/strict');
const {run, checkResponsiveTabStrip} = require('../fixtures/browser-session.cjs');

const {layoutSuite,ticketState,createState,action,one,absent} = require('../fixtures/ticket-layout.cjs');

async function checkTicketPreview(page, name, type) {
  const preview=page.locator('.service-desk-dialog .ticket-device-preview');
  await preview.waitFor();
  assert.equal(await preview.locator('strong').innerText(),name);
  assert.equal(await preview.locator('span').innerText(),type);
  const image=preview.locator('img[alt=""]');
  assert.match(await image.getAttribute('src'),/^data:image\/svg\+xml,/);
  assert.ok(await image.evaluate(async img=>{await img.decode();return img.naturalWidth>0;}));
}

async function checkServiceDesk({page, context, address, browser, errors}) {
  const layout=layoutSuite({
    queue:{root:'#ticket-queue-filters',role:'IT editor',source:'interface/screens/service-desk.html',
      required:'#service-desk-search',rules:()=>({'select':{count:4},'[type="reset"]':{text:'Clear Filters'}})},
    equipment:createState('IT editor',false,false,true),
    'missing-equipment':createState('IT editor',false,3),
    'subject-rejected':createState('IT editor',false,true),
    overview:ticketState('IT editor','[data-ticket-start="assign"]',{},'it-details'),
    priority:ticketState('IT editor','[data-ticket-form="priority"] select'),
    category:ticketState('IT editor','[data-ticket-form="category"] select'),
    assign:action('assign'),close:action('close'),reopen:action('reopen'),
    updates:ticketState('IT editor','[data-ticket-form="messages"] textarea',{'[name="attachments"]':one},'it-details'),
    'invalid-update':ticketState('IT editor','.service-desk-field-error',{'[data-ticket-form="messages"] textarea':one}),
    'read-only':ticketState('IT reader','[data-ticket-tabs]',{'[data-ticket-save-close],[data-ticket-start]':absent}),
    missing:ticketState('IT editor','[data-ticket-error]',{'[data-ticket-save-close],[data-ticket-start]':absent}),
    'linked-equipment':createState('employee',false),
    reply:ticketState('employee','[data-ticket-form="messages"] textarea',{'[type="submit"]':{text:'Send Reply'}})
  });
  const photoSession=await(await context.request.get(address+'/api/session')).json();
  const photo=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAMAAAADCAIAAADZSiLoAAAAF0lEQVR4nGPc4i3JwMDAwMDAxAADCBYAH7MBHuT2+zkAAAAASUVORK5CYII=','base64');
  const uploaded=await context.request.post(address+'/api/account/photo',{
    headers:{Origin:address,'X-CSRF-Token':photoSession.csrf_token,'Content-Type':'image/png'},data:photo});
  assert.equal(uploaded.status(),200,await uploaded.text());
  await page.evaluate(() => switchTab('service-desk'));
  await page.locator('#service-desk-search').waitFor();
  await layout.measure(page,'queue');
  await page.locator('[data-ticket-create]').click();
  const form = page.locator('#service-desk-create-form');
  await form.waitFor();
  await layout.measure(page,'equipment');
  await page.locator('button[form="service-desk-create-form"]').click();
  await form.locator('.service-desk-field-error').first().waitFor();
  assert.equal(await form.locator('.service-desk-field-error').count(),4);
  for(const name of ['categoryId','equipment','subject','description']){
    assert.equal(await form.locator('[name="'+name+'"]').getAttribute('aria-invalid'),'true');
    const ids=await form.locator('[name="'+name+'"]').getAttribute('aria-describedby');
    assert.ok(ids.split(' ').some(id=>id.startsWith('service-desk-field-error')));
  }
  assert.equal(await form.locator('[name="categoryId"]').evaluate(field => field === document.activeElement), true);
  await form.locator('[name="subject"]').fill('Unsaved ticket');
  assert.equal(await form.locator('.service-desk-field-error').count(), 3);
  assert.equal(await page.locator('#toast[data-notification-type="error"]:not(.opacity-0)').count(),0);
  await layout.measure(page,'missing-equipment');
  await checkAlignedFields(page,[['[name="ticketKind"]','[name="categoryId"]']]);
  await page.getByRole('button', {name: 'Cancel', exact: true}).click();
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  assert.equal(await form.locator('[name="subject"]').inputValue(), 'Unsaved ticket');
  await form.locator('[name="equipment"]').selectOption('0');
  await checkTicketPreview(page,'App-VM-01','Virtual Machine');
  assert.equal(await form.locator('.service-desk-field-error').count(), 2);
  await form.locator('[name="categoryId"]').selectOption({index: 1});
  assert.equal(await form.locator('.service-desk-field-error').count(),1);
  await form.locator('[name="subject"]').fill('Fictional <img src=x> fault');
  await form.locator('[name="description"]').fill('Original fault description');
  assert.equal(await form.locator('.service-desk-field-error').count(),0);
  await form.locator('[name="attachments"]').setInputFiles({name: 'original.txt', mimeType: 'text/plain', buffer: Buffer.from('Fictional original file')});
  const createRoute = '**/api/service-desk/it/tickets';
  await page.route(createRoute, route => route.request().method() === 'POST'
    ? route.fulfill({status: 400, json: {error: 'Subject is required.'}}) : route.continue());
  await page.locator('button[form="service-desk-create-form"]').click();
  await form.locator('.service-desk-field-error').filter({hasText:'Subject is required.'}).waitFor();
  assert.equal(await form.locator('[name="subject"]').getAttribute('aria-invalid'), 'true');
  assert.equal(await form.locator('[name="subject"]').evaluate(field => field === document.activeElement), true);
  await layout.measure(page,'subject-rejected');
  assert.equal(await form.locator('[name="description"]').inputValue(), 'Original fault description');
  assert.equal(await form.locator('[name="attachments"]').evaluate(field => field.files[0].name), 'original.txt');
  await form.locator('[name="description"]').fill('Temporary unrelated edit');
  assert.equal(await form.locator('.service-desk-field-error').count(), 1);
  await form.locator('[name="description"]').fill('Original fault description');
  await form.locator('[name="subject"]').fill('Corrected subject');
  assert.equal(await form.locator('.service-desk-field-error').count(), 0);
  await form.locator('[name="subject"]').fill('Fictional <img src=x> fault');
  await page.unroute(createRoute);
  const created = page.waitForResponse(r => r.url().endsWith('/api/service-desk/it/tickets') && r.request().method() === 'POST');
  await page.locator('button[form="service-desk-create-form"]').click();
  const response = await created;
  assert.equal(response.status(), 201, await response.text());
  const ticket = await response.json();
  const ticketPath = '/api/service-desk/it/tickets/' + ticket.id;
  const detailsRoute = '**' + ticketPath;
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  const row=page.locator('[data-ticket-rows] tr').filter({has:page.locator('[data-ticket-open="'+ticket.id+'"]')});
  await row.waitFor();
  const table=row.locator('xpath=ancestor::table');
  assert.deepEqual((await table.locator('thead th').allTextContents()).slice(0,2),['Ticket','Created By']);
  const creatorCell=row.locator('td').nth(1);
  assert.equal(await creatorCell.locator('.service-desk-person > span:last-child').innerText(),'owner');
  assert.equal(await creatorCell.getByText('owner',{exact:true}).count(),1);
  assert.ok((await creatorCell.locator('img').getAttribute('src')).endsWith(ticketPath+'/creatorphoto'));
  await row.locator('[data-ticket-open]').first().click();
  await page.locator('[data-ticket-tabs]').waitFor();
  assert.equal(await page.locator('.service-desk-dialog img[src="x"]').count(), 0);
  const creator=page.locator('.service-desk-dialog .service-desk-person img.loaded');
  await creator.waitFor();
  assert.ok((await creator.getAttribute('src')).endsWith(ticketPath+'/creatorphoto'));
  assert.equal(await creator.getAttribute('alt'),'');
  assert.match(await page.locator('.service-desk-dialog').innerText(),/Created By/);
  await checkResponsiveTabStrip(page,page.locator('[data-ticket-tabs]'),{narrowRows:1,footer:page.locator('[data-ticket-footer]')});
  const tabs = page.locator('[data-ticket-tabs] [role="tab"]');
  await tabs.first().focus();
  await page.keyboard.press('End');
  assert.equal(await tabs.last().getAttribute('aria-selected'), 'true');
  await page.keyboard.press('Home');
  assert.equal(await tabs.first().getAttribute('aria-selected'), 'true');
  await layout.measure(page,'overview');
  await checkTicketPreview(page,'App-VM-01','Virtual Machine');
  assert.ok(await page.locator('[data-ticket-equipment]').isHidden());
  assert.ok(await page.locator('[data-ticket-subtitle]').isHidden());
  for (const field of ['priority','category']) {
    const edit=page.locator('[data-ticket-edit-field="'+field+'"]');
    await edit.click();
    await page.locator('[data-ticket-form="'+field+'"] select').waitFor();
    await layout.measure(page,field);
    await page.locator('[data-ticket-cancel-field="'+field+'"]').click();
    assert.ok(await edit.evaluate(el=>el===document.activeElement));
  }
  // The assignment form requires an eligible technician and changes the ticket status.
  await page.locator('[data-ticket-start="assign"]').click();
  const assign = page.locator('[data-ticket-form="assign"]');
  await assign.waitFor();
  assert.ok(await page.locator('[data-ticket-equipment]').isVisible());
  assert.ok(await page.locator('[data-ticket-subtitle]').isVisible());
  await layout.measure(page,'assign');
  assert.ok(await assign.locator('[type="submit"]').isDisabled());
  await assign.locator('[name="technicianId"]').selectOption({index: 1});
  await assign.locator('[type="submit"]').click();
  await page.getByRole('button', {name: 'Reassign Ticket', exact: true}).waitFor();
  assert.ok(await page.locator('[data-ticket-subtitle]').isHidden());
  assert.match(await page.locator('[data-ticket-body]').innerText(), /In Progress/);
  // Updates are internal by default; original and new attachments are accessible.
  await page.locator('[data-ticket-tab="Updates"]').click();
  const original = page.getByRole('link', {name: 'original.txt', exact: true});
  await original.waitFor();
  await page.locator('.service-desk-message img.loaded').first().waitFor();
  const downloadPromise = page.waitForEvent('download');
  await original.click();
  const download = await downloadPromise;
  assert.equal(download.suggestedFilename(), 'original.txt');
  assert.equal(require('node:fs').readFileSync(await download.path(), 'utf8'), 'Fictional original file');
  const update = page.locator('[data-ticket-form="messages"]');
  await layout.measure(page,'updates');
  const messageRoute = detailsRoute + '/messages';
  let posts = 0;
  page.on('request', request => {
    if (request.url().endsWith('/it/tickets/' + ticket.id + '/messages') && request.method() === 'POST') posts++;
  });
  const plainClose = page.getByRole('button', {name: 'Close Window', exact: true});
  const saveClose = page.getByRole('button', {name: 'Save & Close Window', exact: true});
  await update.locator('[name="body"]').fill('   ');
  await plainClose.click();
  await update.locator('.service-desk-field-error').filter({hasText:'Enter an update before saving.'}).waitFor();
  await layout.measure(page,'invalid-update');
  assert.equal(posts, 0);
  await update.locator('[name="body"]').fill('  ');
  assert.equal(await update.locator('.service-desk-field-error').count(), 1);
  await update.locator('[name="body"]').fill('Reverted update');
  await saveClose.waitFor();
  await update.locator('[name="attachments"]').setInputFiles({name:'empty.txt',mimeType:'text/plain',buffer:Buffer.alloc(0)});
  await page.locator('[data-ticket-tab="History"]').click();
  await plainClose.click();
  await update.locator('.service-desk-field-error').filter({hasText:'Each attachment must be between 1 byte and 10 MB.'}).waitFor();
  assert.equal(await update.locator('[name="attachments"]').getAttribute('aria-invalid'),'true');
  assert.equal(await update.locator('[name="body"]').inputValue(),'Reverted update');
  assert.equal(posts, 0);
  await update.locator('[name="attachments"]').setInputFiles([]);
  assert.equal(await update.locator('.service-desk-field-error').count(),0);
  await saveClose.waitFor();
  await update.locator('[name="body"]').clear();
  await page.getByRole('button', {name: 'Close Window', exact: true}).click();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  assert.equal(posts, 0);
  await page.locator('#ticket-queue-filters [name="status"]').selectOption('In Progress');
  const reopen = () => page.locator('[data-ticket-rows] [data-ticket-open="' + ticket.id + '"]').first().click();
  await reopen();
  await page.locator('[data-ticket-tab="Updates"]').click();
  assert.equal(await update.locator('[name="employeeVisible"]').isChecked(), false);
  await update.locator('[name="employeeVisible"]').check();
  await update.locator('[name="attachments"]').setInputFiles({name: 'steps.txt', mimeType: 'text/plain', buffer: Buffer.from('Fictional steps')});
  await page.locator('[data-ticket-tab="History"]').click();
  await page.getByRole('button', {name: 'Close Window', exact: true}).click();
  const closeWindow = page.getByRole('button', {name: 'Save & Close Window', exact: true});
  await update.locator('.service-desk-field-error').filter({hasText:'Enter an update before saving.'}).waitFor();
  assert.equal(await update.locator('[name="body"]').getAttribute('aria-invalid'), 'true');
  assert.equal(await update.locator('[name="body"]').evaluate(field => field === document.activeElement), true);
  await page.locator('[data-ticket-tab="History"]').click();
  await page.locator('[data-ticket-tab="Updates"]').click();
  await update.locator('.service-desk-field-error').waitFor();
  assert.equal(posts, 0);
  await update.locator('[name="body"]').fill('Fictional progress update');
  assert.equal(await update.locator('.service-desk-field-error').count(), 0);
  await closeWindow.waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  assert.equal(await update.locator('[name="body"]').inputValue(), 'Fictional progress update');
  assert.ok(await update.locator('[name="employeeVisible"]').isChecked());
  assert.equal(await update.locator('[name="attachments"]').evaluate(input => input.files[0].name), 'steps.txt');
  await page.locator('[data-ticket-start="close"]').click();
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  assert.match(await page.locator('[data-ticket-subtitle]').innerText(), /In Progress/);
  assert.equal(await update.locator('[name="body"]').inputValue(), 'Fictional progress update');
  await page.locator('[data-ticket-tab="History"]').click();
  await page.route(messageRoute, route => route.request().method() === 'POST'
    ? route.fulfill({status: 503, json: {error: 'Fictional update failure'}}) : route.continue());
  await closeWindow.click();
  await page.getByText('Fictional update failure', {exact: true}).waitFor();
  assert.equal(await update.locator('[name="body"]').inputValue(), 'Fictional progress update');
  await page.unroute(messageRoute);
  // A conflict must fetch current details and the conversation before showing the same draft.
  await page.locator('[data-ticket-tab="History"]').click();
  await page.route(messageRoute, route => route.request().method() === 'POST'
    ? route.fulfill({status: 409, json: {error: 'This ticket has changed.'}}) : route.continue());
  const rechecked = page.waitForResponse(r => r.url().endsWith(ticketPath) && r.request().method() === 'GET');
  const refreshedUpdates = page.waitForResponse(r => r.url().endsWith(ticketPath + '/messages') && r.request().method() === 'GET');
  await closeWindow.click();
  assert.equal((await rechecked).status(), 200);
  assert.equal((await refreshedUpdates).status(), 200);
  await page.getByText('This ticket has changed.', {exact: true}).waitFor();
  assert.equal(await update.locator('[name="body"]').inputValue(), 'Fictional progress update');
  assert.ok(await update.locator('[name="employeeVisible"]').isChecked());
  assert.equal(await update.locator('[name="attachments"]').evaluate(input => input.files[0].name), 'steps.txt');
  await page.unroute(messageRoute);
  await page.locator('[data-ticket-tab="Overview"]').click();
  await page.setViewportSize({width: 800, height: 440});
  await closeWindow.click();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  assert.equal(posts, 3);
  await page.setViewportSize({width: 1440, height: 950});
  await reopen();
  await page.locator('[data-ticket-tab="Updates"]').click();
  await page.getByText('Fictional progress update', {exact: true}).waitFor();
  const entry = page.locator('.service-desk-message').filter({hasText: 'Fictional progress update'});
  assert.equal(await entry.count(), 1);
  assert.match(await entry.innerText(), /Employee Visible/);
  await entry.locator('img[data-context-profile-photo].loaded').waitFor();
  assert.match(await entry.locator('img').getAttribute('src'),/\/messagephoto\/\d+$/);
  const updateDownload = page.waitForEvent('download');
  await entry.getByRole('link', {name: 'steps.txt', exact: true}).click();
  assert.equal(require('node:fs').readFileSync(await (await updateDownload).path(), 'utf8'), 'Fictional steps');
  await page.locator('[data-ticket-tab="Overview"]').click();
  await page.locator('[data-ticket-start="close"]').click();
  await page.locator('[data-ticket-form="close"] [name="resolutionNote"]').fill('Fictional resolution');
  await layout.measure(page,'close');
  await page.locator('[data-ticket-form="close"] button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('[data-ticket-start="reopen"]'));
  await page.locator('[data-ticket-start="reopen"]').click();
  await layout.measure(page,'reopen');
  await page.locator('[data-ticket-form="reopen"] button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('[data-ticket-start="close"]'));
  await page.getByRole('button', {name: 'Close Window', exact: true}).click();

  // Read-only access must use the fresh response. A missing ticket must clear the entire view.
  await page.locator('#ticket-queue-filters [name="status"]').selectOption('');
  for (const status of [403, 404]) {
    await reopen();
    await page.locator('[data-ticket-tab="Updates"]').click();
    await page.getByText('Fictional progress update', {exact: true}).waitFor();
    await update.locator('textarea').fill('Draft before access changed');
    await page.locator('[data-ticket-tab="Overview"]').click();
    let conversationReads = 0;
    await page.route(detailsRoute, async route => {
      if (status === 404) return route.fulfill({status, json: {error: 'Ticket not found.'}});
      const latest = await route.fetch();
      await route.fulfill({response: latest, json: {...await latest.json(), canEdit: false}});
    });
    await page.route(messageRoute, async route => {
      if (route.request().method() === 'POST') return route.fulfill({status, json: {error: 'Ticket not found.'}});
      conversationReads++;
      const latest = await route.fetch();
      await route.fulfill({response: latest, json: {...await latest.json(), messages: []}});
    });
    await closeWindow.click();
    await page.getByText(status === 403 ? 'You no longer have permission for this Service Desk action.' : 'Ticket not found.', {exact: true}).waitFor();
    assert.equal(await update.count(), 0);
    assert.equal(await page.locator('[data-ticket-save-close],[data-ticket-start]').count(), 0);
    assert.equal(await page.getByText('Fictional progress update', {exact: true}).count(), 0);
    assert.equal(conversationReads, status === 403 ? 1 : 0);
    await layout.measure(page,status===403?'read-only':'missing');
    if (status === 404) {
      assert.ok(await page.locator('[data-ticket-tabs]').isHidden());
      assert.equal(await page.getByText('Original fault description', {exact: true}).count(), 0);
      assert.doesNotMatch(await page.locator('.service-desk-dialog h2').innerText(), /Fictional/);
    }
    await page.getByRole('button',{name:'Close Window',exact:true}).click();
    await page.locator('#modal-container').waitFor({state: 'hidden'});
    await page.unroute(messageRoute);
    await page.unroute(detailsRoute);
  }

  // Use the existing fictional desktop and give the employee access through normal custody.
  const session = await (await context.request.get(address + '/api/session')).json();
  const headers = {Origin: address, 'X-CSRF-Token': session.csrf_token};
  const login = {username: 'morgan', password: 'Fictional staff password'};
  const staff = await context.request.post(address + '/api/staff-members', {headers,
    data: {firstName: 'Morgan', lastName: 'Reed', login}});
  assert.equal(staff.status(), 200, await staff.text());
  const assigned = await context.request.post(address + '/api/equipment/assignments', {headers,
    data: {recipientKind: 'staff', recipientId: (await staff.json()).staffMember.id,
      devices: [{id: 'visual-device-4', revision: 0}]}});
  assert.equal(assigned.status(), 200, await assigned.text());
  const employee = await browser.newContext({ignoreHTTPSErrors: true});
  try {
    await employee.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//, route => route.abort());
    const signedIn = await employee.request.post(address + '/api/login', {headers: {Origin: address}, data: login});
    assert.equal(signedIn.status(), 200, await signedIn.text());
    const employeeSession=await(await employee.request.get(address+'/api/session')).json();
    assert.equal((await employee.request.post(address+'/api/account/photo',{
      headers:{Origin:address,'X-CSRF-Token':employeeSession.csrf_token,'Content-Type':'image/png'},
      data:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAMAAAADCAIAAADZSiLoAAAAF0lEQVR4nGOUbKpgYGBgYGBgYoABBAsAHi0BGYjmHPwAAAAASUVORK5CYII=','base64')})).status(),200);
    const myTickets = await employee.newPage();
    myTickets.on('pageerror', error => errors.push(error.message));
    myTickets.setDefaultTimeout(15000);
    await myTickets.goto(address + '/account#my-tickets');
    await myTickets.locator('#app[aria-busy="false"]').waitFor();
    await myTickets.evaluate(()=>switchTab('equipment'));
    const equipmentRow=myTickets.locator('.my-equipment tbody tr').filter({has:myTickets.locator('[data-my-equipment-detail="visual-device-4"]')});
    await myTickets.setViewportSize({width:1440,height:950});
    await equipmentRow.locator('.my-equipment-actions-cell [data-my-equipment-detail]').waitFor();
    await myTickets.setViewportSize({width:390,height:844});
    const details=equipmentRow.locator('[data-equipment-name-actions] [data-my-equipment-detail]');
    const report=equipmentRow.locator('[data-equipment-name-actions] [data-ticket-report-equipment]');
    await details.waitFor();
    await report.waitFor();
    assert.equal(await equipmentRow.locator('[data-my-equipment-detail]').count(),1);
    assert.equal(await equipmentRow.locator('[data-ticket-report-equipment]').count(),1);
    assert.ok(await report.evaluate(button=>{
      const bounds=button.getBoundingClientRect(),table=button.closest('.device-table-scroll').getBoundingClientRect();
      return bounds.left>=table.left&&bounds.right<=table.right;
    }));
    await details.click();
    await myTickets.locator('.my-equipment-details[open] .my-equipment-facts').waitFor();
    await myTickets.keyboard.press('Escape');
    assert.ok(await details.evaluate(button=>button===document.activeElement));
    await report.click();
    await myTickets.locator('#service-desk-create-form [name="equipment"]').waitFor();
    assert.notEqual(await myTickets.locator('#service-desk-create-form [name="equipment"]').inputValue(),'');
    await checkTicketPreview(myTickets,'Reception-PC','Workstation PC');
    await layout.measure(myTickets,'linked-equipment');
    await myTickets.getByRole('button',{name:'Cancel',exact:true}).click();
    await myTickets.locator('#modal-container').waitFor({state:'hidden'});
    await myTickets.setViewportSize({width:1440,height:950});
    await equipmentRow.locator('.my-equipment-actions-cell [data-my-equipment-detail]').waitFor();
    await myTickets.evaluate(()=>switchTab('my-tickets'));
    await myTickets.locator('[data-employee-ticket-create]').click();
    const create = myTickets.locator('#service-desk-create-form');
    await create.locator('[name="equipment"]').selectOption('0');
    await checkTicketPreview(myTickets,'Reception-PC','Workstation PC');
    await create.locator('[name="ticketKind"]').selectOption('general');
    assert.equal(await create.locator('.ticket-device-preview').count(),0);
    await create.locator('[name="ticketKind"]').selectOption('equipment');
    await checkTicketPreview(myTickets,'Reception-PC','Workstation PC');
    await create.locator('[name="categoryId"]').selectOption({index: 1});
    await create.locator('[name="subject"]').fill('Fictional employee request');
    await create.locator('[name="description"]').fill('Employee ticket description');
    await myTickets.evaluate(() => switchTab('account'));
    await myTickets.getByRole('button', {name: 'Keep Editing', exact: true}).click();
    assert.equal(await create.locator('[name="description"]').inputValue(), 'Employee ticket description');
    const employeeCreated = myTickets.waitForResponse(r => r.url().endsWith('/api/service-desk/personal/tickets') && r.request().method() === 'POST');
    await myTickets.locator('button[form="service-desk-create-form"]').click();
    const employeeResponse = await employeeCreated;
    assert.equal(employeeResponse.status(), 201, await employeeResponse.text());
    const employeeTicket = await employeeResponse.json();
    await myTickets.locator('[data-ticket-rows] [data-ticket-open="' + employeeTicket.id + '"]').first().click();
    await checkTicketPreview(myTickets,'Reception-PC','Workstation PC');
    assert.match(await myTickets.locator('[data-ticket-body]').innerText(),/Equipment Type\s+Workstation PC/);
    await myTickets.locator('[data-ticket-reply]').click();
    const reply = myTickets.locator('[data-ticket-form="messages"]');
    await reply.locator('textarea').fill('Fictional employee reply');
    await layout.measure(myTickets,'reply');
    await myTickets.locator('[data-ticket-tab="History"]').click();
    await myTickets.getByRole('button', {name: 'Close Window', exact: true}).click();
    await myTickets.getByRole('button', {name: 'Keep Editing', exact: true}).click();
    await myTickets.locator('[data-ticket-tab="Updates"]').click();
    assert.equal(await reply.locator('textarea').inputValue(), 'Fictional employee reply');
    await reply.getByRole('button', {name: 'Send Reply', exact: true}).click();
    await myTickets.getByText('Fictional employee reply', {exact: true}).waitFor();
    const replyEntry=myTickets.locator('.service-desk-message').filter({hasText:'Fictional employee reply'});
    await replyEntry.locator('img.loaded').waitFor();
    assert.match(await replyEntry.locator('img').getAttribute('src'),/\/personal\/tickets\/\d+\/messagephoto\/\d+$/);
    const replyPath = '/api/service-desk/personal/tickets/' + employeeTicket.id;
    await myTickets.route('**' + replyPath, route => route.fulfill({status: 503, json: {error: 'Fictional refresh failure'}}));
    const committed = myTickets.waitForResponse(r => r.url().endsWith(replyPath + '/messages') && r.request().method() === 'POST');
    await reply.locator('textarea').fill('Reply committed before refresh failure');
    await reply.getByRole('button', {name: 'Send Reply', exact: true}).click();
    assert.ok((await committed).ok());
    await myTickets.getByText('Fictional refresh failure', {exact: true}).waitFor();
    await myTickets.getByText('Reply sent. The latest ticket details could not be loaded.', {exact: true}).waitFor();
    assert.equal(await reply.count(), 0);
    await myTickets.getByRole('button', {name: 'Close Window', exact: true}).click();
    const messages = await employee.request.get(address + replyPath + '/messages');
    assert.equal((await messages.json()).messages.filter(message => message.body === 'Reply committed before refresh failure').length, 1);
    layout.finish();
  } finally {
    await employee.close();
  }
}

// Exercise the actual stock, custody and both ticket audiences for #502.
async function checkAssetIdentification({page,context,address,browser,errors}){
  const session=await(await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const post=async (route,data)=>{
    const response=await context.request.post(address+route,{headers,data});
    assert.ok(response.ok(),await response.text());
    return response.json();
  };
  await post('/api/settings/features',{feature:'it_assets',enabled:true});
  const login={username:'asset.reader',password:'Fictional asset password'};
  const staff=(await post('/api/staff-members',{firstName:'Asset',lastName:'Reader',login})).staffMember;
  const uuid=()=>require('node:crypto').randomUUID().replace(/-/g,'');
  const today=new Date().toISOString().slice(0,10);
  const receipt=await post('/api/it-assets/receive',{operationId:uuid(),item:{category:'Keyboard',
    trackingMode:'quantity',manufacturer:'Fictional',model:'Example Board',sharedSpecifications:{}},
    quantity:3,readyQuantity:3,receivedOn:today,checks:{itemsChecked:true,conditionChecked:true}});
  const stock=async()=>await(await context.request.get(address+'/api/it-assets/stock')).json();
  const item=(await stock()).items.find(x=>x.id===receipt.stockItemId);
  assert.ok(item);
  await post('/api/it-assets/issue',{operationId:uuid(),stockItemId:item.id,version:item.version,
    quantity:2,recipientKind:'staff',recipientId:staff.id,issuedOn:today,note:'Fictional issue'});
  const issue=(await stock()).issues.find(x=>x.stockItemId===item.id);
  assert.equal(issue.outstanding,2);
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>switchTab('staff'));
  const row=page.locator('[data-staff-id="'+staff.id+'"]');
  await row.waitFor();
  assert.equal(await row.locator('img[data-context-profile-photo]').count(),0);
  assert.equal(await row.locator('.context-profile-avatar').innerText(),'A');
  await row.getByRole('button',{name:'View Details'}).click();
  const assignment=page.locator('section[aria-label="Current Equipment Assignments"] tbody tr').filter({hasText:item.name});
  await assignment.waitFor();
  assert.equal(await assignment.locator('.device-detail').innerText(),'Keyboard');
  assert.match(await assignment.innerText(),/IT Asset · Quantity: 2/);
  const employee=await browser.newContext({ignoreHTTPSErrors:true});
  try{
    await employee.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//,route=>route.abort());
    assert.equal((await employee.request.post(address+'/api/login',{headers:{Origin:address},data:login})).status(),200);
    const proof=await(await employee.request.get(address+'/api/session')).json();
    const categories=await(await employee.request.get(address+'/api/service-desk/personal/categories')).json();
    const created=await employee.request.post(address+'/api/service-desk/personal/tickets',{
      headers:{Origin:address,'X-CSRF-Token':proof.csrf_token},data:{equipmentKind:'stockItem',
        equipmentId:item.id,stockIssueId:issue.id,categoryId:categories.categories[0].id,
        subject:'Fictional Asset fault',description:'Example keyboard fault'}});
    assert.equal(created.status(),201,await created.text());
    const ticket=await created.json();
    const personal=await employee.newPage();personal.on('pageerror',error=>errors.push(error.message));
    await personal.goto(address+'/account#my-tickets');
    await personal.locator('[data-ticket-rows] [data-ticket-open="'+ticket.id+'"]').first().click();
    await personal.getByText('Linked Equipment',{exact:true}).waitFor();
    assert.match(await personal.locator('[data-ticket-body]').innerText(),/Equipment Type\s+Keyboard/);
    assert.equal(await personal.locator('.ticket-device-preview').count(),0);
    await personal.locator('[data-ticket-tab="Updates"]').click();
    assert.match(await personal.locator('[data-ticket-subtitle]').innerText(),/ — Keyboard · /);
    await page.evaluate(()=>switchTab('service-desk'));
    await page.locator('[data-ticket-rows] [data-ticket-open="'+ticket.id+'"]').first().click();
    const equipment=page.locator('[data-ticket-equipment]');
    const panel=page.locator('.device-review-panel').filter({has:page.getByRole('heading',{name:'Equipment',exact:true})});
    await panel.waitFor();
    assert.equal(await page.locator('.service-desk-dialog dt:text-is("Created By")').count(),1);
    assert.equal(await page.locator('.service-desk-dialog dt:text-is("Requester")').count(),0);
    assert.ok(await equipment.isHidden());
    assert.match(await panel.innerText(),/Equipment Type\s+Keyboard/);
    await page.locator('[data-ticket-tab="Updates"]').click();
    await equipment.waitFor();
    assert.equal(await equipment.innerText(),'Device / Asset: '+item.name+' — Keyboard');
    // Unrecorded categories do not produce invented types or empty suffixes.
    const route='**/api/service-desk/it/tickets/'+ticket.id;
    await page.getByRole('button',{name:'Close Window',exact:true}).click();
    await page.locator('#modal-container').waitFor({state:'hidden'});
    await page.route(route,async r=>{
      const response=await r.fetch();
      await r.fulfill({response,json:{...await response.json(),equipmentType:null}});
    });
    await page.locator('[data-ticket-rows] [data-ticket-open="'+ticket.id+'"]').first().click();
    await panel.waitFor();
    assert.equal(await page.locator('.service-desk-dialog dt:text-is("Created By")').count(),1);
    assert.equal(await page.locator('.service-desk-dialog dt:text-is("Requester")').count(),0);
    assert.ok(await equipment.isHidden());
    assert.match(await panel.innerText(),/Equipment Type\s+Not Recorded/);
    await page.locator('[data-ticket-tab="Updates"]').click();
    await equipment.waitFor();
    assert.equal(await equipment.innerText(),'Device / Asset: '+item.name);
    await page.unroute(route);
    console.log('#502 assigned Asset name/category, quantity, both ticket audiences and missing-category fallback passed.');
  }finally{await employee.close();}
}

if (require.main === module) run(checkServiceDesk).then(()=>run(checkAssetIdentification)).catch(error => {console.error(error); process.exitCode = 1;});
