// No equipment defaults to a general request; loading failures still cannot submit.
const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');

const {layoutSuite,ticketState,createState,absent}=require('../fixtures/ticket-layout.cjs');

async function checkEmptyCreation({page, context, browser, address, errors, tmp, python}) {
  const fixtures={stale:ticketState('employee','button[form="service-desk-create-form"]:disabled')};
  for (const scope of ['personal','it']) {
    const role=scope==='personal'?'employee':'IT editor';
    fixtures[scope+'-empty']=createState(role,true);
    fixtures[scope+'-loading']=ticketState(role,'[data-ticket-body] [role="status"]',{'#service-desk-create-form':absent});
    for (const reason of ['category','equipment'])
      fixtures[scope+'-'+reason+'-failure']=ticketState(role,'[data-ticket-error]',{'#service-desk-create-form':absent});
  }
  const layout=layoutSuite(fixtures);
  const session = await (await context.request.get(address + '/api/session')).json();
  const login = {username: 'empty-requester', password: 'Fictional staff password'};
  const staff = await context.request.post(address + '/api/staff-members', {
    headers: {Origin: address, 'X-CSRF-Token': session.csrf_token},
    data: {firstName: 'Empty', lastName: 'Requester', login}
  });
  assert.equal(staff.status(), 200, await staff.text());
  const employee = await browser.newContext({ignoreHTTPSErrors: true});
  try {
    await employee.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//, route => route.abort());
    const signedIn = await employee.request.post(address + '/api/login', {headers: {Origin: address}, data: login});
    assert.equal(signedIn.status(), 200, await signedIn.text());
    const personal = await employee.newPage();
    personal.on('pageerror', error => errors.push(error.message));
    personal.setDefaultTimeout(15000);
    await personal.goto(address + '/account#my-tickets');
    await page.evaluate(() => switchTab('service-desk'));
    for (const [view, selector, scope, message] of [
      [page, '[data-ticket-create]', 'it', 'No authorised equipment is available. Add or check the equipment record before creating a ticket.'],
      [personal, '[data-employee-ticket-create]', 'personal', 'No equipment is available. Ask IT to check your equipment assignment.']
    ]) {
      const trigger = view.locator(selector);
      // Employee choices are genuinely empty; isolate the equivalent IT state at the response boundary.
      const equipmentRoute = '**/api/service-desk/it/equipment';
      if (scope === 'it') await view.route(equipmentRoute, route => route.fulfill({json: {equipment: []}}));
      let posts = 0;
      view.on('request', request => {
        if (request.method() === 'POST' && request.url().includes('/api/service-desk/')) posts++;
      });
      for (const theme of ['light', 'dark']) for (const width of [1440, 390]) {
        await view.setViewportSize({width, height: width === 390 ? 844 : 950});
        await view.evaluate(theme => document.documentElement.classList.toggle('dark', theme === 'dark'), theme);
        await trigger.focus();
        await view.keyboard.press('Enter');
        const body = view.locator('[data-ticket-body]');
        const form = body.locator('#service-desk-create-form');
        await form.waitFor();
        assert.equal(await form.locator('[name="ticketKind"]').inputValue(), 'general');
        assert.ok(await form.locator('[name="equipment"]').isDisabled());
        assert.ok(await form.locator('[data-ticket-equipment-fields]').isHidden());
        if (scope === 'personal') assert.ok(await form.locator('[data-ticket-software-field]').isHidden());
        else assert.ok(await form.locator('[name="requesterStaffId"]').isEnabled());
        assert.equal(await view.locator('[data-ticket-footer] button').count(), 2);
        assert.ok(await view.locator('.service-desk-dialog').evaluate(node => node.scrollWidth <= node.clientWidth));
        if (theme==='light' && width===1440) await layout.measure(view,scope+'-empty');
        await view.addScriptTag({path: process.env.CAFFOOT_AXE_SOURCE || require.resolve('axe-core/axe.min.js')});
        const contrast = await view.evaluate(() => axe.run(document.querySelector('[data-ticket-body]'), {
          runOnly: {type: 'rule', values: ['color-contrast']}
        }));
        assert.deepEqual(contrast.violations, [], 'Empty-state text contrast');
        assert.deepEqual(contrast.incomplete, [], 'Empty-state contrast must be measurable');
        await view.locator('button[form="service-desk-create-form"]').focus();
        await view.keyboard.press('Shift+Tab');
        assert.ok(await view.getByRole('button', {name: 'Cancel', exact: true}).evaluate(node => node === document.activeElement));
        await view.keyboard.press('Enter');
        await view.locator('#modal-container').waitFor({state: 'hidden'});
        assert.ok(await trigger.evaluate(node => node === document.activeElement));
      }
      // A pending or failed category load must never be presented as an empty inventory.
      const categoryRoute = '**/api/service-desk/' + scope + '/categories';
      let release;
      const pending = new Promise(resolve => { release = resolve; });
      let arrived;
      const requested = new Promise(resolve => { arrived = resolve; });
      await view.route(categoryRoute, async route => {
        arrived();
        await pending;
        await route.fulfill({status: 503, json: {error: 'Fictional category failure'}});
      });
      await trigger.click();
      await requested;
      await view.locator('[data-ticket-body]').getByText('Loading…', {exact: true}).waitFor();
      assert.equal(await view.getByText(message, {exact: true}).count(), 0);
      await layout.measure(view,scope+'-loading');
      release();
      await view.locator('[data-ticket-error]').getByText('Fictional category failure', {exact: true}).waitFor();
      assert.equal(await view.getByText(message, {exact: true}).count(), 0);
      assert.equal(await view.locator('#service-desk-create-form').count(), 0);
      await layout.measure(view,scope+'-category-failure');
      await view.getByRole('button', {name: 'Close Window', exact: true}).click();
      await view.unroute(categoryRoute);
      // A failed equipment load is likewise an error, not an empty state.
      const failedEquipmentRoute = '**/api/service-desk/' + scope + '/equipment';
      await view.route(failedEquipmentRoute, route => route.fulfill({status: 503, json: {error: 'Fictional equipment failure'}}));
      await trigger.click();
      await view.locator('[data-ticket-error]').getByText('Fictional equipment failure', {exact: true}).waitFor();
      await layout.measure(view,scope+'-equipment-failure');
      assert.equal(await view.getByText(message, {exact: true}).count(), 0);
      await view.getByRole('button', {name: 'Close Window', exact: true}).click();
      await view.unroute(failedEquipmentRoute);
      if (scope === 'it') await view.unroute(equipmentRoute);
      assert.equal(posts, 0, 'An untouched general request, loading and failed states must not submit a ticket');
    }
    const staffId=(await staff.json()).staffMember.id;
    // A stale equipment link retains its specific error and existing form handling.
    await personal.evaluate(() => {
      const button = document.createElement('button');
      button.id = 'stale-equipment-check';
      button.dataset.ticketReportEquipment = 'unavailable-fictional-device';
      button.dataset.equipmentScope = 'personal';
      button.textContent = 'Stale Equipment';
      document.body.append(button);
    });
    await personal.locator('#stale-equipment-check').click();
    await personal.getByText('This equipment is no longer available for a new ticket.', {exact: true}).waitFor();
    assert.ok(await personal.locator('button[form="service-desk-create-form"]').isDisabled());
    await layout.measure(personal,'stale');
    layout.finish();
    await personal.getByRole('button', {name: 'Cancel', exact: true}).click();
    // Keep the real Report A Problem control open across a committed handover.
    const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
    const assigned=await context.request.post(address+'/api/equipment/assignments',{headers,data:{
      recipientKind:'staff',recipientId:staffId,devices:[{id:'visual-device-4',revision:0},{id:'replacement-desktop',revision:0}]}});
    assert.equal(assigned.status(),200,await assigned.text());
    await personal.evaluate(()=>switchTab('equipment'));
    const report=personal.locator('[data-ticket-report-equipment="visual-device-4"]');
    await report.waitFor();
    const other=await context.request.post(address+'/api/staff-members',{headers,data:{firstName:'Other',lastName:'Recipient'}});
    assert.equal(other.status(),200,await other.text());
    const source=JSON.parse(python("import sqlite3,json,sys; from backend.device_handovers import device_handover_context; db=sqlite3.connect(sys.argv[1]); actor=db.execute(\"SELECT id FROM accounts WHERE username='owner'\").fetchone()[0]; print(json.dumps(device_handover_context(db,actor,'visual-device-4')))",[tmp+'/inventory.sqlite3']));
    const handover=await context.request.post(address+'/api/equipment/reassign',{headers,data:{
      operationId:'stale-ticket-handover',deviceId:'visual-device-4',version:source.version,
      recipientKind:'staff',recipientId:(await other.json()).staffMember.id,
      handedOverOn:new Date().toISOString().slice(0,10),checks:{cleanedWorking:true,dataPreparationConfirmed:true},readyConfirmed:true,note:'Fictional handover'}});
    assert.equal(handover.status(),200,await handover.text());
    let writes=0;
    personal.on('request',request=>{if(request.method()==='POST'&&request.url().endsWith('/api/service-desk/personal/tickets'))writes++;});
    await report.click();
    const form=personal.locator('#service-desk-create-form');await form.waitFor();
    await personal.getByText('This equipment is no longer available for a new ticket. Select another Device or IT Asset to continue.',{exact:true}).waitFor();
    const equipment=form.locator('[name="equipment"]'),submit=personal.locator('button[form="service-desk-create-form"]');
    assert.equal(await equipment.inputValue(),'');
    assert.equal(await equipment.locator('option').count(),2);
    assert.ok(await submit.isDisabled());
    const staleWarning=personal.getByText('This equipment is no longer available for a new ticket. Select another Device or IT Asset to continue.',{exact:true});
    await equipment.selectOption('0');
    assert.ok(await submit.isEnabled());
    assert.ok(await staleWarning.isHidden());
    await equipment.selectOption('');
    assert.ok(await submit.isDisabled());
    assert.ok(await staleWarning.isVisible());
    await form.locator('[name="ticketKind"]').selectOption('general');
    assert.ok(await submit.isEnabled());
    assert.ok(await staleWarning.isHidden());
    await form.locator('[name="ticketKind"]').selectOption('equipment');
    assert.ok(await submit.isDisabled());
    assert.ok(await staleWarning.isVisible());
    await form.locator('[name="categoryId"]').selectOption({index:1});
    await form.locator('[name="subject"]').fill('Explicit replacement ticket');
    await form.locator('[name="description"]').fill('Fictional replacement request');
    await form.evaluate(node=>node.requestSubmit());
    assert.equal(writes,0);
    const tickets=()=>JSON.parse(python("import sqlite3,json,sys; db=sqlite3.connect(sys.argv[1]); print(json.dumps(db.execute('SELECT device_id,device_assignment_id FROM service_desk_tickets').fetchall()))",[tmp+'/inventory.sqlite3']));
    assert.deepEqual(tickets(),[]);
    await form.locator('[name="ticketKind"]').selectOption('general');assert.ok(await submit.isEnabled());
    await form.locator('[name="ticketKind"]').selectOption('equipment');assert.ok(await submit.isDisabled());
    await equipment.selectOption('0');assert.ok(await submit.isEnabled());
    const created=personal.waitForResponse(response=>response.url().endsWith('/api/service-desk/personal/tickets')&&response.request().method()==='POST');
    await submit.click();assert.equal((await created).status(),201);
    const assignment=Number(python("import sqlite3,sys; db=sqlite3.connect(sys.argv[1]); print(db.execute(\"SELECT id FROM device_assignments WHERE device_id='replacement-desktop' AND ended_at IS NULL\").fetchone()[0])",[tmp+'/inventory.sqlite3']));
    assert.deepEqual(tickets(),[['replacement-desktop',assignment]]);
    assert.equal(writes,1);
  } finally {
    await employee.close();
  }
  console.log('Create Ticket general default, loading, failure, stale-link and focus checks passed in both themes at 1440 and 390 px');
}
run(checkEmptyCreation,{prepare:async({tmp,python})=>{
  python("import sqlite3,sys; from backend.inventory import reconstruct_inventory,stage_inventory; db=sqlite3.connect(sys.argv[1]); state=reconstruct_inventory(db); state['devices'].append(dict(id='replacement-desktop',name='Replacement Desktop',type='Desktop',location='Office',mountType='On A Desk',primaryIp='',status='Active',typeDetails={})); stage_inventory(db,state)",[tmp+'/inventory.sqlite3']);
}}).catch(error => { console.error(error); process.exitCode = 1; });
