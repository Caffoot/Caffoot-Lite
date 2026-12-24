// Verify failed technician lookup, no alternative and empty Correct Update in a real ticket.
const assert=require('node:assert/strict');
const {run}=require('../fixtures/browser-session.cjs');
async function checkTicketRecovery({page,address}){
  await page.evaluate(()=>switchTab('service-desk'));
  await page.locator('[data-ticket-create]').click();
  const create=page.locator('#service-desk-create-form');
  await create.locator('[name="equipment"]').selectOption('0');
  await create.locator('[name="categoryId"]').selectOption({index:1});
  await create.locator('[name="subject"]').fill('Fictional recovery ticket');
  await create.locator('[name="description"]').fill('Fictional recovery test');
  const created=page.waitForResponse(r=>r.url().endsWith('/api/service-desk/it/tickets')&&r.request().method()==='POST');
  await page.locator('button[form="service-desk-create-form"]').click();
  const response=await created;assert.equal(response.status(),201);
  const {id}=await response.json();
  await page.locator('#modal-container').waitFor({state:'hidden'});
  const open=()=>page.locator('[data-ticket-rows] [data-ticket-open="'+id+'"]').first().click();
  await open();
  const action=page.locator('[data-ticket-start="assign"]'),form=page.locator('[data-ticket-form="assign"]');
  const match=url=>url.pathname.endsWith('/tickets/'+id+'/technicians');
  const cancel=page.locator('[data-ticket-cancel]');
  for(const reassign of [false,true]){
    {
      let reads=0;
      const reject=route=>{reads++;return route.fulfill({status:503,json:{error:'Fictional technician read failure'}});};
      await page.route(match,reject);
      for(const width of [1440,390,320])for(const theme of ['light','dark']){
        await page.setViewportSize({width,height:950});await page.evaluate(theme=>caffootSetTheme(theme),theme);
        await action.focus();await page.keyboard.press('Enter');
        await cancel.waitFor();
        await page.waitForFunction(()=>document.activeElement.matches('[data-ticket-cancel]'));
        assert.equal(await page.locator('[data-ticket-error]').textContent(),'Fictional technician read failure');
        assert.ok(await cancel.evaluate(el=>{const b=el.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return el.contains(hit)&&el.matches(':focus-visible');}));
        await page.keyboard.press('Enter');
        await page.locator('[data-ticket-tab="Overview"]:focus').waitFor();
      }
      assert.equal(reads,6);
      await page.unroute(match,reject);
      // A delayed reply may not move focus away from another control in the same ticket.
      let release,started;const hold=new Promise(r=>release=r),seen=new Promise(r=>started=r);
      const delayed=async route=>{started();await hold;await route.fulfill({status:503,json:{error:'Fictional delayed technician failure'}});};
      await page.route(match,delayed);
      await action.focus();await page.keyboard.press('Enter');await seen;
      const close=page.getByRole('button',{name:'Close Window',exact:true});
      await close.focus();release();await cancel.waitFor();
      assert.ok(await close.evaluate(el=>el===document.activeElement));
      await cancel.click();await action.waitFor();await page.unroute(match,delayed);
      console.log((reassign?'Reassign':'Assign')+' six keyboard failures and delayed newer focus verified.');
    }
    if(!reassign){
      await action.click();await form.waitFor();
      await form.locator('[name="technicianId"]').selectOption({index:1});
      await form.locator('[type="submit"]').click();
      await page.getByRole('button',{name:'Reassign Ticket',exact:true}).waitFor();
    }else {
      await action.click();await form.waitFor();
      // The fixture may offer another technician. Use a controlled empty permitted list
      // to verify this distinct successful reply, rather than treating failure as empty.
      await cancel.click();await action.waitFor();
      const empty=route=>route.fulfill({status:200,json:{technicians:[]}});
      await page.route(match,empty);
      await action.focus();await page.keyboard.press('Enter');await form.waitFor();
      assert.ok(await form.getByText('No other authorised technician is available.').isVisible());
      assert.ok(await form.locator('[type="submit"]').isDisabled());
      assert.ok(await form.locator('[name="technicianId"]').evaluate(el=>el===document.activeElement));
      await cancel.click();await action.waitFor();await page.unroute(match,empty);
    }
  }
  await page.locator('[data-ticket-tab="Updates"]').click();
  await page.locator('[data-ticket-form="messages"] [name="body"]').fill('Fictional update for correction');
  await page.getByRole('button',{name:'Save & Close Window',exact:true}).click();
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.locator('#ticket-queue-filters [name="status"]').selectOption('In Progress');
  await open();await page.locator('[data-ticket-tab="Updates"]').click();
  const entry=page.locator('.service-desk-message').filter({hasText:'Fictional update for correction'});
  await entry.locator('[data-ticket-edit-message]').click();
  const correction=page.locator('[data-ticket-form="edit-message"]'),text=correction.locator('textarea');
  await text.fill('');
  let writes=0;page.on('request',r=>{if(r.method()==='POST'&&r.url().includes('/tickets/'+id+'/messages/'))writes++;});
  await correction.locator('[type="submit"]').click();
  await correction.locator('.service-desk-field-error').waitFor();
  const focused=await text.evaluate(el=>({focused:el===document.activeElement,actual:document.activeElement.tagName,invalid:el.getAttribute('aria-invalid')}));
  console.log('Empty Correct Update: '+JSON.stringify(focused));
  assert.equal(writes,0);
  assert.equal(focused.invalid,'true');
  assert.equal(focused.focused,true);
}
if(require.main===module)run(checkTicketRecovery).catch(error=>{console.error(error);process.exitCode=1;});
