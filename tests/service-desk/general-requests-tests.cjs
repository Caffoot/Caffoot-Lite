// General requests work with every optional feature off and keep their personal audience.
const {checkAlignedFields} = require('../fixtures/ui-layout.cjs');
const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');
const {layoutSuite,ticketState,createState} = require('../fixtures/ticket-layout.cjs');

async function checkGeneralRequests({page, context, browser, address, errors, python, tmp}) {
  const layout=layoutSuite({
    'employee-general':createState('employee',true),
    'employee-category-invalid':createState('employee',true,2),
    'employee-attachment':createState('employee',true),
    'employee-overview':ticketState('employee','[data-ticket-reply]',{},'personal'),
    'employee-updates':ticketState('employee','[data-ticket-form="messages"] textarea',{},'personal'),
    'on-behalf':createState('IT editor',true)
  });
  const admin = await (await context.request.get(address+'/api/session')).json();
  const headers = {Origin:address,'X-CSRF-Token':admin.csrf_token};
  const login = {username:'general-requester',password:'Fictional requester password'};
  const saved = await context.request.post(address+'/api/staff-members',{headers,
    data:{firstName:'General',lastName:'Requester',login}});
  assert.equal(saved.status(),200,await saved.text());
  const staff = (await saved.json()).staffMember;
  for (const feature of ['devices','ipam','racks','suppliers','equipment_lifecycle','it_assets']) {
    const response = await context.request.post(address+'/api/settings/features',{headers,data:{feature,enabled:false,confirmDisable:true}});
    assert.equal(response.status(),200,await response.text());
  }
  const employee = await browser.newContext({ignoreHTTPSErrors:true});
  try {
    await employee.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//,route=>route.abort());
    const signedIn = await employee.request.post(address+'/api/login',{headers:{Origin:address},data:login});
    assert.equal(signedIn.status(),200,await signedIn.text());
    const personal = await employee.newPage();
    personal.on('pageerror',error=>errors.push(error.message));
    personal.setDefaultTimeout(15000);
    await personal.goto(address+'/account');
    await personal.locator('[data-account-my-tickets]:not([hidden])').waitFor();
    assert.ok(await personal.locator('[data-account-my-equipment]').isHidden());
    await personal.locator('[data-account-my-tickets] button').click();
    await personal.locator('[data-employee-ticket-create]').click();
    const form = personal.locator('#service-desk-create-form');
    await form.waitFor();
    assert.equal(await form.locator('[name="ticketKind"]').inputValue(),'general');
    assert.ok(await form.locator('[data-ticket-equipment-fields]').isHidden());
    assert.ok(await form.locator('[data-ticket-software-field]').isHidden());
    await layout.measure(personal,'employee-general');
    await form.locator('[name="subject"]').fill('Draft question');
    await personal.locator('button[form="service-desk-create-form"]').click();
    const category = form.locator('[name="categoryId"]');
    assert.ok(await category.evaluate(field => field === document.activeElement && field.getAttribute('aria-invalid') === 'true'));
    assert.equal(await personal.locator('#service-desk-field-error').textContent(), 'Select a category for this request.');
    assert.equal(await form.locator('[name="subject"]').inputValue(), 'Draft question');
    assert.equal(await personal.locator('#toast[data-notification-type="error"]:not(.opacity-0)').count(),0);
    await layout.measure(personal,'employee-category-invalid');
    assert.equal(await form.locator('[name="ticketKind"]').inputValue(),'general');
    await form.locator('[name="categoryId"]').selectOption({label:'Software / Applications'});
    await form.locator('[name="subject"]').fill('Fictional general advice');
    await form.locator('[name="description"]').fill('Advice without any equipment record');
    await form.locator('[name="attachments"]').setInputFiles({name:'question.txt',mimeType:'text/plain',buffer:Buffer.from('Fictional attachment')});
    await layout.measure(personal,'employee-attachment');
    const created = personal.waitForResponse(response=>response.url().endsWith('/personal/tickets')&&response.request().method()==='POST');
    await personal.locator('button[form="service-desk-create-form"]').click();
    const response = await created;
    assert.equal(response.status(),201,await response.text());
    const ticket = await response.json();
    const row = personal.locator('[data-ticket-rows] tr').filter({has:personal.locator('[data-ticket-open="'+ticket.id+'"]')});
    await row.getByText('General IT Request',{exact:true}).waitFor();
    assert.ok(await personal.getByText('Showing 1 of 1 ticket',{exact:true}).isVisible());
    await personal.reload();
    await personal.locator('[data-ticket-open="'+ticket.id+'"]').first().click();
    await personal.getByRole('heading',{name:'General IT Request',exact:true}).waitFor();
    await personal.getByRole('heading',{name:'Original Request',exact:true}).waitFor();
    await layout.measure(personal,'employee-overview');
    assert.equal(await personal.locator('.service-desk-dialog dt:text-is("Requester")').count(),0);
    assert.equal(await personal.locator('.service-desk-dialog dt:text-is("Created By")').count(),1);
    assert.equal(await personal.getByText('Linked To IT Inventory',{exact:true}).count(),0);
    await personal.getByRole('tab',{name:/^Updates/}).click();
    await personal.getByText('Follow replies and updates shared with you by IT.',{exact:true}).waitFor();
    await layout.measure(personal,'employee-updates');
    assert.equal(await personal.getByText(/authorised Department members/).count(),0);
    await personal.getByRole('button',{name:'Close Window',exact:true}).click();
    await personal.locator('[data-ticket-scope="department"]').click();
    await personal.getByText('No tickets match the selected filters.',{exact:true}).waitFor();
    assert.equal(await personal.locator('[data-ticket-open="'+ticket.id+'"]').count(),0);
    await page.goto(address+'/inventory#service-desk');
    await page.locator('[data-ticket-create]').click();
    const behalf = page.locator('#service-desk-create-form');
    await behalf.waitFor();
    assert.equal(await behalf.locator('[name="ticketKind"]').inputValue(),'general');
    await page.locator('button[form="service-desk-create-form"]').click();
    await behalf.locator('.service-desk-field-error').first().waitFor();
    assert.equal(await behalf.locator('.service-desk-field-error').count(),4);
    assert.equal(await behalf.locator('[name="categoryId"]').evaluate(field=>field===document.activeElement),true);
    for(const name of ['categoryId','requesterStaffId','subject','description'])
      assert.equal(await behalf.locator('[name="'+name+'"]').getAttribute('aria-invalid'),'true');
    await behalf.locator('[name="requesterStaffId"]').selectOption(staff.id);
    await behalf.locator('[name="categoryId"]').selectOption({label:'General Question'});
    await behalf.locator('[name="subject"]').fill('Fictional request on behalf');
    await behalf.locator('[name="description"]').fill('Raised by IT for the requester');
    await layout.measure(page,'on-behalf');
    await checkAlignedFields(page,[['[name="ticketKind"]','[name="categoryId"]']]);
    const onBehalf = page.waitForResponse(response=>response.url().endsWith('/it/tickets')&&response.request().method()==='POST');
    await page.locator('button[form="service-desk-create-form"]').click();
    const behalfResponse = await onBehalf;
    assert.equal(behalfResponse.status(),201,await behalfResponse.text());
    const behalfTicket = await behalfResponse.json();
    const onBehalfRow=page.locator('[data-ticket-rows] tr').filter({has:page.locator('[data-ticket-open="'+behalfTicket.id+'"]')});
    const creator=onBehalfRow.locator('td').nth(1);
    await creator.waitFor();
    assert.equal(await creator.locator('.service-desk-person > span:last-child').innerText(),'owner');
    assert.doesNotMatch(await creator.innerText(),/General Requester|Created By/);
    assert.equal(await creator.locator('.context-profile-avatar').innerText(),'o');
    await onBehalfRow.locator('[data-ticket-open]').first().click();
    await page.getByRole('heading',{name:'General IT Request',exact:true}).waitFor();
    await page.getByRole('heading',{name:'Original Request',exact:true}).waitFor();
    const ticketDetails=async id=>(await context.request.get(address+'/api/service-desk/it/tickets/'+id)).json();
    assert.equal((await ticketDetails(behalfTicket.id)).employee,'General Requester');
    assert.equal(await page.locator('.service-desk-dialog').getByText('General Requester',{exact:true}).count(),0);
    assert.ok(await page.locator('.service-desk-dialog').getByText('owner',{exact:true}).count()>0);
    for (const theme of ['light','dark']) for (const width of [1440,390]) {
      await page.setViewportSize({width,height:900});
      await page.evaluate(theme=>document.documentElement.classList.toggle('dark',theme==='dark'),theme);
      assert.ok(await page.locator('.service-desk-dialog').evaluate(node=>node.scrollWidth<=node.clientWidth));
    }
    await page.getByRole('button',{name:'Close Window',exact:true}).click();
    layout.finish();
    await page.setViewportSize({width:1440,height:950});
    await page.evaluate(()=>caffootSetTheme('light'));
    const categories=await (await context.request.get(address+'/api/service-desk/it/categories')).json();
    // The same requester can have no saved name or share the creator's display name.
    for(const name of ['', 'owner']){
      python(`import sqlite3,sys
with sqlite3.connect(sys.argv[1]+'/inventory.sqlite3') as db:
    db.execute("UPDATE staff_members SET first_name=?,last_name='' WHERE id=?",sys.argv[2:])`,[tmp,name,staff.id]);
      const response=await context.request.post(address+'/api/service-desk/it/tickets',{headers,
        data:{ticketKind:'general',requesterStaffId:staff.id,categoryId:categories.categories[0].id,
          subject:'Help with a new account',description:'Please check the account settings.'}});
      assert.equal(response.status(),201,await response.text());
      const saved=await ticketDetails((await response.json()).id);
      const requester=name||'Unnamed Staff Member';
      for(const view of [page,personal]){
        await view.goto(address+(view===page?'/inventory#service-desk':'/account#my-tickets'));
        await view.reload();
        await view.locator('[data-ticket-rows] [data-ticket-open="'+saved.id+'"]').first().click();
        const facts=view.locator('.service-desk-dialog');
        await facts.locator('dt:text-is("Created By")').waitFor();
        assert.equal(saved.employee || 'Unnamed Staff Member',requester);
        assert.equal(await facts.locator('dt:text-is("Requester")').count(),0);
        assert.equal(await facts.locator('dt:text-is("Created By")').count(),1);
        assert.equal(await facts.locator('dt:text-is("Created By") + dd .service-desk-person > span:last-child').innerText(),'owner');
        if(view===page){
          const subtitle=facts.locator('[data-ticket-subtitle]');
          assert.ok(await subtitle.isHidden());
          await facts.locator('[data-ticket-tab="History"]').click();
          assert.equal(await subtitle.innerText(),saved.status+' · '+saved.priority+' Priority');
        }
        await view.getByRole('button',{name:'Close Window',exact:true}).click();
      }
    }
  } finally { await employee.close(); }
}
run(checkGeneralRequests).catch(error=>{console.error(error);process.exitCode=1;});
