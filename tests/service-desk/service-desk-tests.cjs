// Check ticket form rendering, safe text and keyboard navigation in the real workspace.
const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');

async function checkServiceDesk({page, context, address, browser, errors}) {
  await page.evaluate(() => switchTab('service-desk'));
  await page.locator('[data-ticket-create]').click();
  const form = page.locator('#service-desk-create-form');
  await form.waitFor();
  await form.locator('[name="subject"]').fill('Unsaved ticket');
  await page.getByRole('button', {name: 'Cancel', exact: true}).click();
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  assert.equal(await form.locator('[name="subject"]').inputValue(), 'Unsaved ticket');
  await form.locator('[name="equipment"]').selectOption('0');
  await form.locator('[name="categoryId"]').selectOption({index: 1});
  await form.locator('[name="subject"]').fill('Fictional <img src=x> fault');
  await form.locator('[name="description"]').fill('Original fault description');
  await form.locator('[name="attachments"]').setInputFiles({name: 'original.txt', mimeType: 'text/plain', buffer: Buffer.from('Fictional original file')});
  const created = page.waitForResponse(r => r.url().endsWith('/api/service-desk/it/tickets') && r.request().method() === 'POST');
  await page.locator('button[form="service-desk-create-form"]').click();
  const response = await created;
  assert.equal(response.status(), 201, await response.text());
  const ticket = await response.json();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  await page.locator('[data-ticket-rows] [data-ticket-open="' + ticket.id + '"]').first().click();
  await page.locator('[data-ticket-tabs]').waitFor();
  assert.equal(await page.locator('.service-desk-dialog img[src="x"]').count(), 0);
  const tabs = page.locator('[data-ticket-tabs] [role="tab"]');
  await tabs.first().focus();
  await page.keyboard.press('End');
  assert.equal(await tabs.last().getAttribute('aria-selected'), 'true');
  await page.keyboard.press('Home');
  assert.equal(await tabs.first().getAttribute('aria-selected'), 'true');
  // The assignment form requires an eligible technician and changes the ticket status.
  await page.locator('[data-ticket-start="assign"]').click();
  const assign = page.locator('[data-ticket-form="assign"]');
  await assign.waitFor();
  assert.ok(await assign.locator('[type="submit"]').isDisabled());
  await assign.locator('[name="technicianId"]').selectOption({index: 1});
  await assign.locator('[type="submit"]').click();
  await page.getByRole('button', {name: 'Reassign Ticket', exact: true}).waitFor();
  assert.match(await page.locator('[data-ticket-subtitle]').innerText(), /In Progress/);
  // Updates are internal by default; original and new attachments are accessible.
  await page.locator('[data-ticket-tab="Updates"]').click();
  const original = page.getByRole('link', {name: 'original.txt', exact: true});
  await original.waitFor();
  const downloadPromise = page.waitForEvent('download');
  await original.click();
  const download = await downloadPromise;
  assert.equal(download.suggestedFilename(), 'original.txt');
  assert.equal(require('node:fs').readFileSync(await download.path(), 'utf8'), 'Fictional original file');
  const update = page.locator('[data-ticket-form="messages"]');
  const messageRoute = '**/api/service-desk/it/tickets/' + ticket.id + '/messages';
  let posts = 0;
  page.on('request', request => {
    if (request.url().endsWith('/it/tickets/' + ticket.id + '/messages') && request.method() === 'POST') posts++;
  });
  await update.locator('[name="body"]').fill('Reverted update');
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
  const closeWindow = page.getByRole('button', {name: 'Close Window', exact: true});
  await closeWindow.click();
  await page.getByText('Enter an update before saving.', {exact: true}).waitFor();
  assert.equal(posts, 0);
  await update.locator('[name="body"]').fill('Fictional progress update');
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
  await page.locator('[data-ticket-tab="Overview"]').click();
  await page.setViewportSize({width: 800, height: 440});
  await closeWindow.click();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  assert.equal(posts, 2);
  await page.setViewportSize({width: 1440, height: 950});
  await reopen();
  await page.locator('[data-ticket-tab="Updates"]').click();
  await page.getByText('Fictional progress update', {exact: true}).waitFor();
  const entry = page.locator('.service-desk-message').filter({hasText: 'Fictional progress update'});
  assert.equal(await entry.count(), 1);
  assert.match(await entry.innerText(), /Employee Visible/);
  const updateDownload = page.waitForEvent('download');
  await entry.getByRole('link', {name: 'steps.txt', exact: true}).click();
  assert.equal(require('node:fs').readFileSync(await (await updateDownload).path(), 'utf8'), 'Fictional steps');
  await page.locator('[data-ticket-tab="Overview"]').click();
  await page.locator('[data-ticket-start="close"]').click();
  await page.locator('[data-ticket-form="close"] [name="resolutionNote"]').fill('Fictional resolution');
  await page.locator('[data-ticket-form="close"] button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('[data-ticket-start="reopen"]'));
  await page.locator('[data-ticket-start="reopen"]').click();
  await page.locator('[data-ticket-form="reopen"] button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('[data-ticket-start="close"]'));
  await page.getByRole('button', {name: 'Close Window', exact: true}).click();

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
    const myTickets = await employee.newPage();
    myTickets.on('pageerror', error => errors.push(error.message));
    myTickets.setDefaultTimeout(15000);
    await myTickets.goto(address + '/account#my-tickets');
    await myTickets.locator('[data-employee-ticket-create]').click();
    const create = myTickets.locator('#service-desk-create-form');
    await create.locator('[name="equipment"]').selectOption('0');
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
    await myTickets.locator('[data-ticket-reply]').click();
    const reply = myTickets.locator('[data-ticket-form="messages"]');
    await reply.locator('textarea').fill('Fictional employee reply');
    await myTickets.locator('[data-ticket-tab="History"]').click();
    await myTickets.getByRole('button', {name: 'Close Window', exact: true}).click();
    await myTickets.getByRole('button', {name: 'Keep Editing', exact: true}).click();
    await myTickets.locator('[data-ticket-tab="Updates"]').click();
    assert.equal(await reply.locator('textarea').inputValue(), 'Fictional employee reply');
    await reply.getByRole('button', {name: 'Send Reply', exact: true}).click();
    await myTickets.getByText('Fictional employee reply', {exact: true}).waitFor();
  } finally {
    await employee.close();
  }
}

if (require.main === module) run(checkServiceDesk).catch(error => {console.error(error); process.exitCode = 1;});
