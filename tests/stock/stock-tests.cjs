// Check receipt controls, exact stock summaries and accessible report drill-downs.
const assert = require('node:assert/strict');
const {run, state, observePendingValidation} = require('../fixtures/browser-session.cjs');
const {layoutSuite, checkAlignedFields, checkValidationAppearance, checkControlAppearance} = require('../fixtures/ui-layout.cjs');

// The first read and its report must wait for a deliberate retry after failure.
async function checkStockInitialRecovery({page,context,address,tmp,python}) {
  const session=await (await context.request.get(address+'/api/session')).json();
  const enabled=await context.request.post(address+'/api/settings/features',{
    headers:{Origin:address,'X-CSRF-Token':session.csrf_token},data:{feature:'it_assets',enabled:true}
  });
  assert.equal(enabled.status(),200,await enabled.text());
  const dump=()=>python('import sqlite3,sys; print(chr(10).join(sqlite3.connect(sys.argv[1]).iterdump()))',[tmp+'/inventory.sqlite3']);
  const panel=page.locator('#stock-panel');
  const failed=panel.getByRole('heading',{name:'Stock Could Not Be Loaded',exact:true});
  const reload=panel.getByRole('button',{name:'Reload Stock',exact:true});
  for(const [endpoint,status] of [['stock',0],['report',503],['stock',403]]) {
    await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
    let attempts=0,allow=false,delay=false,writes=0;
    const reads={stock:0,report:0};
    const before=dump();
    const match=url=>url.pathname==='/api/it-assets/'+endpoint;
    const track=request=>{
      const path=new URL(request.url()).pathname;
      if(path==='/api/it-assets/stock')reads.stock++;
      if(path==='/api/it-assets/report')reads.report++;
      if(path.startsWith('/api/it-assets/')&&request.method()!=='GET')writes++;
    };
    page.on('request',track);
    await page.route(match,async route=>{
      attempts++;
      if(delay)await new Promise(resolve=>setTimeout(resolve,450));
      if(allow||attempts>3)await route.continue();
      else if(status===0)await route.abort('failed');
      else await route.fulfill({status,json:{error:'Stock information could not be loaded. Try again.'}});
    });
    const checkFailure=async count=>{
      await failed.waitFor();
      assert.equal(await reload.count(),1);
      assert.equal(await panel.locator('[role="alert"]').count(),1);
      assert.equal(await panel.getByRole('heading',{name:'Loading Stock',exact:true}).count(),0);
      assert.equal(await panel.locator('#stock-report-days,#stock-receipt-form,.stock-inventory-table').count(),0);
      await page.waitForTimeout(400);
      assert.equal(attempts,count,endpoint+' must not retry without the user');
      assert.deepEqual(reads,{stock:count,report:count});
    };
    await page.evaluate(()=>switchTab('it-assets'));
    await checkFailure(1);
    if(endpoint==='stock'&&status===0){
      await checkControlAppearance(page,{reload},'Stock initial recovery');
      await page.addScriptTag({path:process.env.CAFFOOT_AXE_SOURCE||require.resolve('axe-core/axe.min.js')});
      for(const width of [1440,390,320])for(const theme of ['light','dark']){
        await page.setViewportSize({width,height:950});await page.evaluate(theme=>caffootSetTheme(theme),theme);
        await reload.scrollIntoViewIfNeeded();
        assert.ok(await reload.evaluate(el=>{
          const box=el.getBoundingClientRect(),hit=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);
          return box.left>=0&&box.right<=innerWidth&&el.contains(hit);
        }),width+' '+theme+' recovery action reachable');
        assert.ok(await failed.isVisible());
        const contrast=await page.evaluate(()=>axe.run('#stock-panel',{runOnly:['color-contrast']}));
        assert.deepEqual(contrast.violations,[],width+' '+theme+' Stock recovery contrast');
        console.log('Stock recovery contrast '+width+'/'+theme+': '+contrast.passes.length+' passing rules, '+contrast.incomplete.length+' incomplete.');
      }
      await page.setViewportSize({width:1440,height:950});await page.evaluate(()=>caffootSetTheme('light'));
      await page.evaluate(()=>window.scrollTo(0,0));
      if(process.env.CAFFOOT_VALIDATION_SCREENSHOTS)await page.screenshot({animations:'disabled',path:process.env.CAFFOOT_VALIDATION_SCREENSHOTS+'/stock-initial-load-recovery-desktop-light.png'});
    }
    await page.locator('#stock-tab-inventory').click();
    await checkFailure(1);
    await page.evaluate(()=>switchTab('dashboard'));
    await page.evaluate(()=>switchTab('it-assets'));
    await checkFailure(1);
    await reload.focus();await reload.press('Enter');
    await checkFailure(2);
    delay=true;allow=true;
    await reload.click();
    // A second activation during the outstanding request must not start another read.
    await reload.evaluate(button=>button.click());
    await panel.getByRole('heading',{name:'No Stock Received',exact:true}).waitFor();
    assert.equal(await failed.count(),0);
    assert.equal(await reload.count(),0);
    await page.locator('#stock-tab-overview').click();
    await panel.locator('#stock-report-days').waitFor();
    assert.ok(await panel.getByText('No stock categories recorded.',{exact:true}).isVisible());
    assert.equal(attempts,3);assert.deepEqual(reads,{stock:3,report:3});assert.equal(writes,0);assert.equal(dump(),before);
    await page.unroute(match);page.off('request',track);
    console.log('Stock initial '+endpoint+' ('+(status||'transport')+'): one attempt, stable error through tabs/navigation, one failed deliberate retry, one successful retry, empty data and unchanged SQLite.');
  }
}

// A first-load pair owns its recovery until both reads and access checks finish.
async function checkStockDelayedRecovery({page,context,address,tmp,python}) {
  const dump=()=>python('import sqlite3,sys; print(chr(10).join(sqlite3.connect(sys.argv[1]).iterdump()))',[tmp+'/inventory.sqlite3']);
  const panel=page.locator('#stock-panel');
  const reload=panel.getByRole('button',{name:'Reload Stock',exact:true});
  const failure=panel.getByRole('heading',{name:'Stock Could Not Be Loaded',exact:true});
  // Exercise both endpoint orderings, then a real access withdrawal while loading.
  for(const [early,lateStatus,revoke] of [['stock',403,false],['report',401,false],['stock',403,true]]){
    await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
    const before=dump(),reads={stock:0,report:0};
    let writes=0,accessChecks=0,releaseLate,releaseAccess,startLate,startAccess;
    const lateGate=new Promise(resolve=>releaseLate=resolve);
    const accessGate=new Promise(resolve=>releaseAccess=resolve);
    const lateStarted=new Promise(resolve=>startLate=resolve);
    const accessStarted=new Promise(resolve=>startAccess=resolve);
    const readsMatch=url=>['/api/it-assets/stock','/api/it-assets/report'].includes(url.pathname);
    const sessionMatch=url=>url.pathname==='/api/session';
    const track=request=>{if(new URL(request.url()).pathname.startsWith('/api/it-assets/')&&request.method()!=='GET')writes++;};
    page.on('request',track);
    await page.route(readsMatch,async route=>{
      const endpoint=new URL(route.request().url()).pathname.split('/').at(-1);
      if(++reads[endpoint]!==1)return route.continue();
      if(endpoint===early)return route.fulfill({status:503,json:{error:'Stock information could not be loaded. Try again.'}});
      startLate();await lateGate;
      if(revoke)return route.continue();
      return route.fulfill({status:lateStatus,json:{error:'Stock access could not be confirmed. Try again.'}});
    });
    await page.route(sessionMatch,async route=>{
      accessChecks++;startAccess();await accessGate;return route.continue();
    });
    try{
      const first=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/it-assets/'+early&&r.status()===503);
      await page.evaluate(()=>switchTab('it-assets'));
      await lateStarted;await first;
      const pending=async()=>{
        await page.evaluate(()=>{switchTab('dashboard');switchTab('it-assets');});
        await panel.getByRole('heading',{name:'Loading Stock',exact:true}).waitFor();
        assert.equal(await reload.count(),0);
        assert.equal(await failure.count(),0);
        assert.equal(await panel.locator('#stock-report-days,#stock-receipt-form,.stock-inventory-table').count(),0);
        await page.waitForTimeout(200);
        assert.deepEqual(reads,{stock:1,report:1});
      };
      await pending();
      let afterWithdrawal=null;
      if(revoke){
        // Disable the feature through the real administrator API while the other read is held.
        const session=await(await context.request.get(address+'/api/session')).json();
        const result=await context.request.post(address+'/api/settings/features',{
          headers:{Origin:address,'X-CSRF-Token':session.csrf_token},data:{feature:'it_assets',enabled:false,confirmDisable:true}
        });
        assert.equal(result.status(),200,await result.text());
        afterWithdrawal=dump();
      }
      const late=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/it-assets/'+(early==='stock'?'report':'stock')&&r.status()===lateStatus);
      releaseLate();await late;await accessStarted;
      await pending();
      assert.equal(accessChecks,1);
      releaseAccess();
      if(revoke){
        await page.getByRole('heading',{name:'IT Assets Not Available',exact:true}).waitFor();
        assert.equal(await page.locator('#sidebar [data-tab="it-assets"]').isVisible(),false);
        assert.equal(await reload.count(),0);
        assert.equal(await page.locator('#stock-panel,#stock-report-days,#stock-return-form').count(),0);
        assert.equal((await context.request.get(address+'/api/it-assets/stock')).status(),403);
        assert.equal((await context.request.get(address+'/api/it-assets/report?days=30')).status(),403);
        await page.waitForTimeout(200);
        assert.deepEqual(reads,{stock:1,report:1});
        assert.equal(dump(),afterWithdrawal);
        console.log('Stock delayed access: actual feature withdrawal was authoritative; cached data unavailable, both endpoints denied, no retry or stock write.');
      }else{
        await failure.waitFor();assert.equal(await reload.count(),1);
        await page.waitForTimeout(200);assert.deepEqual(reads,{stock:1,report:1});
        await reload.focus();await reload.press('Enter');
        await panel.locator('#stock-report-days').waitFor();
        await page.locator('#stock-tab-inventory').click();
        await panel.locator('[data-stock-action="details"]').filter({hasText:'Fictional History Laptop'}).waitFor();
        await panel.locator('[data-stock-action="registered-details"]').filter({hasText:'Fictional History Laptop'}).waitFor();
        assert.equal(await reload.count(),0);
        assert.equal(await failure.count(),0);
        await page.waitForTimeout(200);
        assert.deepEqual(reads,{stock:2,report:2});
        assert.equal(dump(),before);
        console.log('Stock delayed '+early+' failure / sibling '+lateStatus+': no retry before either read or access refresh settled; one deliberate successful recovery of populated stock; unchanged SQLite.');
      }
      assert.equal(writes,0);
    }finally{
      releaseLate();releaseAccess();
      await page.unroute(readsMatch);await page.unroute(sessionMatch);page.off('request',track);
    }
  }
}

// Enter Stock through an existing Device action and retain the selected original issue.
async function checkStockWorkflowRecovery({page,context,browser,address,tmp,python}) {
  const dump=()=>python('import sqlite3,sys; print(chr(10).join(sqlite3.connect(sys.argv[1]).iterdump()))',[tmp+'/inventory.sqlite3']);
  const before=dump();
  let reads=0,allow=false;
  const match=url=>url.pathname==='/api/it-assets/report';
  await page.route(match,async route=>{
    reads++;
    if(allow||reads>2)await route.continue();
    else await route.fulfill({status:503,json:{error:'Stock information could not be loaded. Try again.'}});
  });
  const enter=async()=>{
    await page.evaluate(()=>{switchTab('devices');openDeviceDetailView('history-device');selectDeviceDetailsTab('assigned');});
    const action=page.locator('#device-details-panel-assigned [data-equipment-action="return-device-stock"]');
    await action.waitFor();
    const source=await action.getAttribute('data-id');
    await action.click();return source;
  };
  const source=await enter();
  const panel=page.locator('#stock-panel');
  const failed=panel.getByRole('heading',{name:'Stock Could Not Be Loaded',exact:true});
  const reload=panel.getByRole('button',{name:'Reload Stock',exact:true});
  await failed.waitFor();await page.waitForTimeout(400);
  assert.equal(reads,1);assert.equal(await panel.locator('#stock-return-form').count(),0);
  assert.equal(await enter(),source);
  await failed.waitFor();await page.waitForTimeout(400);
  assert.equal(reads,1);assert.equal(await reload.count(),1);
  allow=true;await reload.click();
  const form=panel.locator('#stock-return-form');
  await form.waitFor();assert.equal(await form.locator('[name="returnSource"]').inputValue(),source);
  assert.equal(await failed.count(),0);assert.equal(reads,2);
  await form.locator('[name="returnNote"]').fill('Fictional unsaved return note');
  await page.locator('#stock-tab-overview').click();
  await page.getByRole('button',{name:'Keep Editing',exact:true}).click();
  assert.equal(await form.locator('[name="returnNote"]').inputValue(),'Fictional unsaved return note');
  assert.equal(dump(),before);
  await page.unroute(match);
  const identities=JSON.parse(require('node:fs').readFileSync(tmp+'/movement-sessions.json','utf8'));
  for(const role of ['movement-reader','movement-denied']){
    const restricted=await browser.newContext({ignoreHTTPSErrors:true});
    await restricted.addCookies([{name:identities.cookie,value:identities[role],url:address}]);
    for(const endpoint of ['stock','report?days=30']){
      const response=await restricted.request.get(address+'/api/it-assets/'+endpoint);
      assert.equal(response.status(),role==='movement-reader'?200:403);
    }
    await restricted.close();
  }
  console.log('Stock workflow recovery: actual Device Return Equipment action, retained selected populated issue, draft discard protection and unchanged SQLite; actual Stock/report read permissions checked.');
}

async function checkStockReadinessFeedback({page,context,address}, individual=false) {
  const session=await (await context.request.get(address+'/api/session')).json();
  const enabled=await context.request.post(address+'/api/settings/features',{
    headers:{Origin:address,'X-CSRF-Token':session.csrf_token},data:{feature:'it_assets',enabled:true}
  });
  assert.equal(enabled.status(),200,await enabled.text());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>switchTab('it-assets'));
  await page.locator('#stock-tab-receive').click();
  const receipt=page.locator('#stock-receipt-form');
  await receipt.locator('#stock-category').selectOption('Mouse');
  const description=individual?'Fictional individual readiness mouse':'Fictional readiness mouse';
  await receipt.locator('#stock-model').fill(description);
  if(individual){
    await receipt.locator('#stock-tracking-mode').selectOption('individual');
    await receipt.locator('#stock-serial-number').fill('FICT-IC005-001');
  }
  const received=page.waitForResponse(r=>r.url()===address+'/api/it-assets/receive'&&r.request().method()==='POST');
  await receipt.locator('[type="submit"]').click();
  assert.equal((await received).status(),200);
  await receipt.waitFor({state:'detached'});
  await page.locator('#stock-tab-inventory').click();
  await page.getByRole('button',{name:description,exact:true}).click();
  const form=page.locator('#stock-readiness-form');
  const quantity=form.locator('[name="readyQuantity"]');
  const items=form.locator('[name="itemsChecked"]');
  const condition=form.locator('[name="conditionChecked"]');
  const feedback=form.locator('#stock-field-error');
  const response=()=>page.waitForResponse(r=>r.url()===address+'/api/it-assets/readiness'&&r.request().method()==='POST');
  if(individual){
    assert.ok(await quantity.evaluate(element=>element.readOnly));
    const unit=form.locator('[name=readyUnitIds]');
    assert.equal(await unit.getAttribute('aria-label'),'Ready: FICT-IC005-001');
    assert.ok(!(await form.innerText()).includes(await unit.inputValue()));
    await unit.check();
    assert.equal(await quantity.inputValue(),'1');
  }else await quantity.fill('1');
  const rejected=response();
  await form.locator('[type="submit"]').click();
  assert.equal((await rejected).status(),400);
  await feedback.waitFor();
  assert.match(await feedback.innerText(),/quantity\/items and condition checks/);
  assert.ok(await (individual?items:quantity).evaluate(element=>document.activeElement===element));
  for(const field of [quantity,items,condition]){
    assert.equal(await field.getAttribute('aria-invalid'),'true');
    assert.match(await field.getAttribute('aria-describedby'),/stock-field-error/);
  }
  await checkValidationAppearance(page,condition,feedback,{light:'rgb(137, 32, 32)',name:individual?'stock-individual-readiness':'stock-readiness'});
  await items.check();
  assert.ok(await feedback.isVisible());
  assert.equal(await condition.getAttribute('aria-invalid'),'true');
  assert.equal(await quantity.inputValue(),'1');
  await condition.check();
  assert.ok(await feedback.isVisible(),'Both checks are revalidated when the user submits.');
  const saved=response();
  await observePendingValidation(page,address+'/api/it-assets/readiness',()=>form.locator('[type="submit"]').click(),feedback);
  assert.equal((await saved).status(),200);
  await feedback.waitFor({state:'detached'});
  const stock=await (await context.request.get(address+'/api/it-assets/stock')).json();
  assert.equal(stock.items.find(item=>item.model===description).balances.readyToIssue,1);
  console.log('Stock readiness: rejection stayed linked to all controls after one check, then corrected submission saved one ready item.');
}

// Two identical receipts need distinct names even when neither unit has markings.
async function checkUnmarkedUnits(page,stock,recipient) {
  const tab=name=>page.locator('#stock-tab-'+name).click();
  const model='Workshop Mouse';
  const save=async selector=>{
    const control=page.locator(selector+' [type=submit]');
    const button=await control.elementHandle();
    await control.click();
    await button.waitForElementState('hidden');
  };
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>switchTab('it-assets'));
  await tab('receive');
  await page.locator('#stock-category').selectOption('Mouse');
  await page.locator('#stock-model').fill(model);
  await page.locator('#stock-tracking-mode').selectOption('individual');
  await save('#stock-receipt-form');
  const item=(await stock()).items.find(row=>row.model===model);
  await tab('receive');
  await page.locator('[data-stock-action=mode-existing]').click();
  await page.locator('#stock-existing').selectOption(item.id);
  await save('#stock-receipt-form');
  const data=await stock();
  const receipts=data.receipts.filter(row=>row.stockItemId===item.id);
  assert.equal(receipts.length,2);
  const units=receipts.map(row=>{
    const movement=data.movements.find(event=>event.id===row.id&&event.kind==='received');
    assert.equal(movement.stockUnitId,row.units[0].id);
    return {label:'Receipt (Movement '+row.id+')',id:movement.stockUnitId};
  });
  assert.notEqual(units[0].id,units[1].id);
  const choose=async (form,selected,ready=false)=>{
    const root=page.locator('#stock-'+form+'-form');
    for(const unit of units){
      const name=(ready?'Ready: ':'')+unit.label;
      const checkbox=root.getByRole('checkbox',{name,exact:true});
      assert.equal(await checkbox.inputValue(),unit.id);
      assert.ok((await root.innerText()).includes(name));
      assert.ok(!(await root.innerText()).includes(unit.id));
      if(selected.includes(unit))await checkbox.press('Space');
    }
  };
  await tab('inventory');
  await page.getByRole('button',{name:model,exact:true}).click();
  await choose('readiness',units,true);
  for(const name of ['itemsChecked','conditionChecked'])await page.locator('#stock-readiness-form [name='+name+']').check();
  await save('#stock-readiness-form');
  await tab('issue');
  await page.locator('#stock-issue-item').selectOption(item.id);
  await page.locator('#stock-recipient-kind').selectOption('department');
  await page.locator('#stock-recipient-id').selectOption(String(recipient.id));
  await choose('issue',units);
  await page.locator('#stock-issue-form [type=submit]').click();
  const confirmation=page.locator('#stock-issue-confirmation');
  for(const unit of units){
    await confirmation.getByText(unit.label,{exact:true}).waitFor();
    assert.ok(!(await confirmation.innerText()).includes(unit.id));
  }
  await save('#stock-issue-confirmation');
  const issued=await stock();
  for(const unit of units){
    const issue=issued.issues.find(row=>row.stockUnitId===unit.id);
    await tab('return');
    const source=page.locator('#stock-return-source');
    await source.selectOption('stock:'+issue.id);
    assert.ok((await source.locator('option:checked').textContent()).includes(unit.label));
    await save('#stock-return-form');
  }
  await page.getByRole('button',{name:model,exact:true}).click();
  await choose('preparation',units);
  await page.locator('#stock-preparation-form [name=cleanedWorking]').check();
  await save('#stock-preparation-form');
  await tab('writeoff');
  await page.locator('#stock-write-off-target').selectOption('item:'+item.id);
  await choose('writeoff',[units[0]]);
  await page.locator('#stock-write-off-reason').fill('Damaged switch');
  await save('#stock-writeoff-form');
  const saved=(await stock()).items.find(row=>row.id===item.id);
  assert.equal(saved.units.find(row=>row.id===units[0].id).balances.written_off,1);
  assert.equal(saved.units.find(row=>row.id===units[1].id).ready,true);
  console.log('Receipt references distinguished two unmarked units through confirmation, return, preparation and selective write-off.');
}

async function checkStockErrorPosition(page,form,names){
  const original=page.viewportSize();
  for(const [width,theme] of [[1440,'light'],[1024,'dark'],[390,'light']]){
    await page.setViewportSize({width,height:768});
    await page.evaluate(mode=>caffootSetTheme(mode),theme);
    for(const name of names){
      const field=form.locator('[name="'+name+'"]');
      const position=await field.evaluate(input=>{
        const messages=input.getAttribute('aria-describedby').split(/\s+/)
          .map(id=>document.getElementById(id)).filter(el=>el?.classList.contains('stock-field-error'));
        const control=input.getBoundingClientRect(),error=messages[0].getBoundingClientRect();
        const column=input.closest('.record-form-field').getBoundingClientRect();
        return [messages.length,input.closest('.record-form-field').contains(messages[0]),
          error.top>=control.bottom,Math.abs(control.left-error.left)<=1,error.right<=column.right+1,error.height>0];
      });
      assert.deepEqual(position,[1,true,true,true,true,true],name+' feedback at '+width+' in '+theme);
    }
  }
  await page.setViewportSize(original);
  await page.evaluate(()=>caffootSetTheme('light'));
}

async function checkStock({page, context, address, python, tmp}) {
  async function checkStockEdges(id){
    const edges=await page.evaluate(id=>{
      const element=document.querySelector('#stock-'+id+'-form');
      const parent=element.parentElement,style=getComputedStyle(parent);
      const panel=parent.getBoundingClientRect(),form=element.getBoundingClientRect();
      return [form.left-panel.left-parent.clientLeft-parseFloat(style.paddingLeft),
        panel.left+parent.clientLeft+parent.clientWidth-parseFloat(style.paddingRight)-form.right];
    },id);
    assert.ok(edges.every(gap=>Math.abs(gap)<1),id+' form should align with both edges of its stock section '+edges);
  }
  const stockFixture=(id,action,extra)=>({
    root:'#stock-'+id+'-form.aligned-record-form',required:'.stock-form-actions',
    role:'IT Assets editor',
    source:'interface/stock-intake.js:108-159,590-744; interface/styles/staff.css:63-113; interface/styles/components.css mobile action rule',
    rules:width=>({
      '.stock-form-actions > button[type="submit"]':{count:1,text:action,...(width<=700?{min:{height:44}}:{})},
      '.stock-form-actions > button[type="button"]':{count:1,text:'Cancel',...(width<=700?{min:{height:44}}:{})},
      ...extra
    })
  });
  const select=id=>id+', '+id+'[data-caffoot-search="true"].caffoot-search-native + .caffoot-select-host > button.caffoot-search-trigger';
  const receiptFields={
    '[data-stock-action="mode-existing"]':{count:1,readable:true,reachable:true},
    '#stock-quantity':{count:1},
    '#caffoot-uk-stock-received-on':{count:1},
    '#stock-ready-quantity':{count:1}
  };
  const layout=layoutSuite({
    individual:stockFixture('receipt','Record Receipt',{
      '#stock-individual-fields:enabled':{count:1},'#stock-serial-number':{count:1},'#stock-asset-tag':{count:1}
    }),
    readiness:stockFixture('readiness','Save Readiness Change',{'#stock-ready-quantity':{count:1},'#stock-reason':{count:1}}),
    preparation:stockFixture('preparation','Mark Ready To Issue',{'[name="cleanedWorking"]:checked':{count:1}}),
    writeoff:stockFixture('writeoff','Record Write Off',{
      '#stock-write-off-reason':{count:1},[select('#stock-write-off-target')]:{count:1},
      '.stock-card-stack>.card>.record-form-field+.staff-fields':{count:1,css:{marginTop:'18px'}},
      '#stock-writeoff-unit-choices:empty+.record-form-field':{count:1,css:{marginTop:'18px'}}
    }),
    blocked:stockFixture('correction','Save Correction',{'[type="submit"]:disabled':{count:1},'#stock-correction-validation':{count:1}}),
    preview:stockFixture('correction','Save Correction',{'[type="submit"]:enabled':{count:1},'.stock-correction-balances':{count:1}}),
    // Only the measured Receive Stock reference receives precise field metrics.
    'stock-receive-new':stockFixture('receipt','Record Receipt',{
      ...receiptFields,
      '.staff-fields':{count:2,css:{rowGap:'10px',columnGap:'14px'}},
      '#stock-computer-fields .stock-capacity-fields':{count:2},
      [select('#stock-memory-unit')]:{count:1,size:{height:42}},
      [select('#stock-storage-unit')]:{count:1,size:{height:42}},
      '.record-form-field':{css:{rowGap:'7px'}},
      '.record-form-field > label':{css:{fontSize:'13px',fontWeight:'750',lineHeight:'16px'}},
      ...Object.fromEntries([select('#stock-category'),select('#stock-tracking-mode'),
        '#stock-manufacturer','#stock-model','#stock-quantity','#stock-ready-quantity',
        '#stock-processor','#stock-memory','#stock-storage'].map(selector=>[selector,{count:1,size:{height:42}}])),
      '#stock-computer-fields':{count:1},'#stock-existing-fields':{count:0,present:1}
    }),
    'stock-receive-existing':stockFixture('receipt','Record Receipt',{
      ...receiptFields,'#stock-existing-fields':{count:1},
      '#stock-new-fields':{count:0,present:1},'#stock-computer-fields':{count:0,present:1},
      [select('#stock-existing')]:{count:1}
    }),
    'stock-receive-error':stockFixture('receipt','Record Receipt',{
      ...receiptFields,'#stock-model':{count:1},'#stock-computer-fields':{count:0,present:1},
      '#stock-field-error':{count:1}
    }),
    'stock-issue':stockFixture('issue','Issue Equipment',{
      [select('#stock-issue-item')]:{count:1},
      [select('#stock-recipient-id')]:{count:1},'#stock-issue-quantity':{count:1}
    }),
    'stock-return':stockFixture('return','Record Return',{
      [select('#stock-return-source')]:{count:1},'#stock-quantity-returned':{count:1}
    })
  });
  const session = await (await context.request.get(address + '/api/session')).json();
  const enabled = await context.request.post(address + '/api/settings/features', {
    headers: {Origin: address, 'X-CSRF-Token': session.csrf_token}, data: {feature: 'it_assets', enabled: true}});
  assert.equal(enabled.status(), 200, await enabled.text());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('it-assets'));
  await page.locator('#stock-tab-receive').click();
  const form = page.locator('#stock-receipt-form');
  await form.waitFor();
  assert.equal(await page.locator('#stock-category option[value="Desktop"]').innerText(), 'Workstation PC');
  assert.ok(await page.locator('#stock-computer-fields').isVisible());
  await layout.measure(page,'stock-receive-new');
  await checkStockEdges('receipt');
  await checkAlignedFields(page,[['#stock-memory','#stock-memory-unit'],['#stock-storage','#stock-storage-unit']],{
    boundary:[768,721,720]
  });
  assert.ok(await page.locator('#stock-computer-fields').evaluate(section=>
    [...section.querySelectorAll('.stock-capacity-fields')].every(row=>
      row.firstElementChild.getBoundingClientRect().width>row.lastElementChild.getBoundingClientRect().width)),
    'Each capacity is wider than its unit at desktop width');
  await page.locator('#stock-tracking-mode').selectOption('individual');
  await layout.measure(page,'individual');
  await page.locator('#stock-tracking-mode').selectOption('quantity');
  assert.ok(await page.locator('#stock-individual-fields').isHidden());
  assert.ok(await form.evaluate(element=>{
    const date=element.querySelector('#stock-received-on');
    const shared=element.querySelector('#stock-computer-fields');
    return Boolean(date.compareDocumentPosition(shared)&Node.DOCUMENT_POSITION_FOLLOWING);
  }));
  await form.locator('[data-stock-action="mode-existing"]').click();
  assert.ok(await page.locator('#stock-computer-fields').isHidden());
  assert.ok(await page.locator('#stock-memory').isDisabled());
  await layout.measure(page,'stock-receive-existing');
  await checkStockEdges('receipt');
  await form.locator('[data-stock-action="mode-new"]').click();
  await page.locator('#stock-category').selectOption('Mouse');
  assert.ok(await page.locator('#stock-computer-fields').isHidden());
  const toast=await page.locator('#toast-message').textContent();
  await page.locator('#stock-quantity').fill('0');
  await form.locator('[type="submit"]').click();
  assert.equal(await form.locator('#stock-quantity').getAttribute('aria-invalid'),'true');
  assert.equal(await form.locator('#stock-model').getAttribute('aria-invalid'),'true');
  await form.locator('#stock-model').fill('   ');assert.equal(await form.locator('#stock-model').getAttribute('aria-invalid'),'true');
  await page.evaluate(()=>caffootSetTheme('dark'));
  assert.equal(await form.locator('#stock-quantity').inputValue(),'0');
  assert.equal(await form.locator('#stock-quantity').getAttribute('aria-invalid'),'true');
  await page.evaluate(()=>caffootSetTheme('light'));
  const feedback=form.locator('#stock-field-error');
  assert.match(await feedback.innerText(),/Model \/ Description/);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'stock-model');
  assert.equal(await page.locator('#toast-message').textContent(),toast);
  await layout.measure(page,'stock-receive-error');
  await checkStockErrorPosition(page,form,['model','quantity']);
  await form.locator('#stock-manufacturer').fill('Fictional');
  assert.equal(await form.locator('.stock-field-error').count(),2);
  await form.locator('#stock-manufacturer').fill('');
  await page.locator('#stock-quantity').fill('5');
  assert.ok(await feedback.isVisible());
  await page.locator('#stock-model').fill('Fictional Mouse');
  assert.equal(await feedback.count(),0);
  const receivedDate=form.locator('#caffoot-uk-stock-received-on'),savedDate=await receivedDate.inputValue();
  await receivedDate.fill('');await form.locator('#stock-model').fill('');
  await form.locator('[type="submit"]').click();
  assert.equal(await receivedDate.getAttribute('aria-invalid'),'true');assert.ok(await form.locator('.caffoot-uk-date-error').textContent());
  assert.equal(await form.locator('#stock-model').getAttribute('aria-invalid'),'true');
  const errorIds=await receivedDate.getAttribute('aria-describedby');
  assert.ok(!errorIds.includes('stock-field-error'));
  assert.equal(await page.evaluate(()=>document.activeElement.id),'stock-model');
  await receivedDate.fill(savedDate);assert.equal(await form.locator('.caffoot-uk-date-error').textContent(),'');
  assert.equal(await form.locator('#stock-model').getAttribute('aria-invalid'),'true');
  await form.locator('#stock-model').fill('Fictional Mouse');
  await form.locator('[name="itemsChecked"]').check();
  await form.locator('[name="conditionChecked"]').check();
  await page.locator('#stock-ready-quantity').fill('3');
  const receiptRoute='**/api/it-assets/receive';
  const dump=()=>python('import sqlite3,sys; print(chr(10).join(sqlite3.connect(sys.argv[1]).iterdump()))',[tmp+'/inventory.sqlite3']);
  // Keep the draft valid so that the feedback comes from the real receipt handler.
  const beforeModelError=dump();
  await page.route(receiptRoute,route=>{
    const request=route.request().postDataJSON();
    request.item.model='';
    return route.continue({postData:JSON.stringify(request)});
  },{times:1});
  const modelResponse=page.waitForResponse(response=>response.url()===address+'/api/it-assets/receive');
  await form.locator('[type="submit"]').click();
  assert.equal((await modelResponse).status(),400);
  await feedback.waitFor();
  assert.equal(await feedback.innerText(),'Model / Description is required');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'stock-model');
  await checkStockErrorPosition(page,form,['model']);
  assert.equal(await form.locator('#stock-model').inputValue(),'Fictional Mouse');
  assert.equal(dump(),beforeModelError);
  await form.locator('#stock-model').fill('Fictional Mouse');
  assert.equal(await feedback.count(),0);
  // Keep the visible date valid so the real server, not the browser adapter, rejects the altered request.
  for(const invalidDate of ['2027-02-30','not-a-date']){
    const before=dump();
    await page.route(receiptRoute,route=>route.continue({
      postData:JSON.stringify({...route.request().postDataJSON(),receivedOn:invalidDate})
    }));
    const response=page.waitForResponse(r=>r.url()===address+'/api/it-assets/receive'&&r.request().method()==='POST');
    await form.locator('[type="submit"]').click();
    const rejected=await response;assert.equal(rejected.status(),400);
    assert.equal((await rejected.json()).error,'Enter a valid Date Received');
    await feedback.waitFor();
    assert.equal(await feedback.innerText(),'Enter a valid Date Received');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'caffoot-uk-stock-received-on');
    assert.equal(await receivedDate.getAttribute('aria-invalid'),'true');
    assert.match(await receivedDate.getAttribute('aria-describedby'),/\bstock-field-error\b/);
    assert.ok(await receivedDate.evaluate(element=>element.closest('.record-form-field').contains(document.getElementById('stock-field-error'))));
    const dateBox=await receivedDate.boundingBox(),messageBox=await feedback.boundingBox();
    assert.ok(Math.abs(dateBox.x-messageBox.x)<2&&messageBox.y>=dateBox.y+dateBox.height,'receipt message stays beneath the date, not the adjacent quantity');
    assert.equal(await page.locator('#stock-ready-quantity').inputValue(),'3');
    assert.equal(await page.locator('#stock-quantity').inputValue(),'5');
    assert.equal(await page.locator('#stock-model').inputValue(),'Fictional Mouse');
    assert.equal(await receivedDate.inputValue(),savedDate);
    assert.equal(dump(),before);
    await page.unroute(receiptRoute);
  }
  await checkValidationAppearance(page,receivedDate,feedback,{light:'rgb(137, 32, 32)',name:'stock-date-received'});
  // Editing the visible date removes the associated error; resubmit the same corrected draft.
  await receivedDate.fill('29/02/2024');await receivedDate.press('Tab');
  assert.equal(await feedback.count(),0);
  assert.equal(await form.locator('input[name="receivedOn"]').inputValue(),'2024-02-29');
  await receivedDate.fill(savedDate);await receivedDate.press('Tab');
  assert.equal(await page.locator('#stock-ready-quantity').inputValue(),'3');
  assert.equal(await page.locator('[data-stock-summary="awaiting"]').innerText(), '2');
  assert.match(await page.locator('.staff-side-stack').innerText(), /Awaiting Checks\s+2/);
  await page.locator('#stock-tab-overview').click();
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  await page.evaluate(() => switchTab('account'));
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  assert.equal(await page.locator('#stock-ready-quantity').inputValue(), '3');
  await form.locator('button[type="submit"]').click();
  await page.waitForFunction(() => !document.getElementById('stock-receipt-form'));
  await page.locator('#stock-tab-overview').click();
  await page.locator('#stock-overview').waitFor();
  assert.match(await page.locator('.stock-readiness-donut').getAttribute('aria-label'), /3 ready and 2 awaiting/);
  assert.equal(await page.locator('[data-stock-action="report-drill"][data-status="awaiting"] .stathead').innerText(),'Awaiting Checks Or Preparation');
  const dates=page.locator('.stock-report-controls time');
  const range=await dates.allTextContents();
  assert.equal(range.length,2);
  for(const day of range)assert.match(day,/^\d{2}\/\d{2}\/\d{4}$/);
  assert.ok((await page.locator('.stock-movement-chart').getAttribute('aria-label')).includes(range.join(' to ')));
  await page.locator('[data-stock-action="report-drill"][data-status="movements"]').click();
  assert.ok((await page.locator('#stock-panel').innerText()).includes('Dashboard movement selection · '+range.join(' – ')));
  await page.locator('#stock-tab-overview').click();
  await page.getByText('Equipment Distribution — Data Table', {exact: true}).click();
  assert.ok(await page.getByRole('cell', {name: '5', exact: true}).first().isVisible());
  await page.locator('[data-stock-action="report-drill"][data-status="ready"]').first().click();
  assert.equal(await page.locator('#stock-tab-inventory').getAttribute('aria-selected'), 'true');
  assert.match(await page.locator('#stock-panel').innerText(), /Dashboard selection/);
  assert.match(await page.locator('#stock-panel').innerText(),/Dashboard selection: All Categories · Ready To Issue\./);
  for(const [status,label] of [['held','Physically Held'],['awaiting','Awaiting Checks Or Preparation'],['issued','Currently Issued'],['all','All Stock'],['low','Items Below Minimum'],['unregistered','Unregistered Quantity Stock'],['registered','Registered Canonical Devices'],['individual','Individually Tracked IT Assets']]){
    await page.locator('#stock-tab-overview').click();await page.locator('#stock-overview').waitFor();
    await page.locator('[data-stock-action="report-drill"][data-status="'+status+'"]').first().click();
    assert.ok((await page.locator('#stock-panel').innerText()).includes('Dashboard selection: All Categories · '+label+'.'),status);
  }

  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('it-assets'));
  await page.locator('#stock-tab-overview').click();
  const reportResponse = page.waitForResponse(response => response.url().includes('/api/it-assets/report') && response.url().includes('90'));
  await page.locator('#stock-report-days').selectOption('90');
  assert.equal((await reportResponse).status(), 200);
  // Use the receipt already recorded above for the complete circulation journey.
  const stock = async () => {
    const response = await context.request.get(address + '/api/it-assets/stock');
    assert.equal(response.status(), 200, await response.text());
    return response.json();
  };
  const item = (await stock()).items.find(row => row.model === 'Fictional Mouse');
  assert.ok(item);
  const recipientResponse = await context.request.post(address + '/api/departments', {
    headers: {Origin: address, 'X-CSRF-Token': session.csrf_token}, data: {name: 'Fictional Stock Department'}});
  assert.equal(recipientResponse.status(), 200, await recipientResponse.text());
  const recipient = (await recipientResponse.json()).department;
  await page.locator('#stock-tab-issue').click();
  await page.locator('#stock-issue-item').selectOption(String(item.id));
  await page.locator('#stock-recipient-kind').selectOption('department');
  await page.locator('#stock-recipient-id').selectOption(String(recipient.id));
  const issueForm = page.locator('#stock-issue-form');
  await page.locator('#stock-issue-quantity').fill('4');
  assert.ok(await issueForm.locator('[type="submit"]').isDisabled());
  await page.locator('#stock-issue-quantity').fill('2');
  await layout.measure(page,'stock-issue');
  const beforeIssue = await stock();
  await page.getByRole('button', {name: 'Issue Equipment', exact: true}).click();
  const confirmation = page.locator('#stock-issue-confirmation');
  await confirmation.waitFor();
  assert.match(await confirmation.innerText(), /Fictional Stock Department/);
  assert.match(await confirmation.innerText(), /Quantity\s+2/);
  assert.deepEqual(await stock(), beforeIssue);
  await confirmation.getByRole('button', {name: 'Back To Edit', exact: true}).click();
  assert.equal(await page.locator('#stock-issue-quantity').inputValue(), '2');
  await page.getByRole('button', {name: 'Issue Equipment', exact: true}).click();
  const issueSaved = page.waitForResponse(r => r.url() === address + '/api/it-assets/issue' && r.request().method() === 'POST');
  await confirmation.getByRole('button', {name: 'Confirm Issue', exact: true}).click();
  assert.equal((await issueSaved).status(), 200);
  await page.waitForFunction(() => document.getElementById('stock-tab-inventory')?.getAttribute('aria-selected') === 'true');
  let data = await stock();
  const issue = data.issues.find(row => row.stockItemId === item.id);
  assert.equal(issue.outstanding, 2);
  assert.equal(data.items.find(row => row.id === item.id).balances.readyToIssue, 1);
  // Return one unit to preparation, then confirm the actual working check.
  await page.locator('#stock-tab-return').click();
  await page.locator('#stock-return-source').selectOption('stock:' + issue.id);
  await page.locator('#stock-quantity-returned').fill('1');
  const returnForm = page.locator('#stock-return-form');
  const issued=issue.issuedOn.split('-').reverse().join('/');
  assert.match(issue.issuedOn,/^\d{4}-\d{2}-\d{2}$/);
  assert.ok((await returnForm.locator('#stock-original-issue').innerText()).includes('Issued '+issued+' ·'));
  assert.ok(await returnForm.locator('[data-stock-wipe]').isHidden());
  assert.match(await returnForm.locator('#stock-return-summary').innerText(), /1 Awaiting Preparation/);
  await layout.measure(page,'stock-return');
  await returnForm.locator('[name="returnNote"]').fill('Unsubmitted return note');
  await page.locator('#stock-tab-inventory').click();
  await page.getByRole('button', {name: 'Discard Changes', exact: true}).click();
  assert.deepEqual(await stock(), data);
  await page.locator('#stock-tab-return').click();
  await page.locator('#stock-return-source').selectOption('stock:' + issue.id);
  await page.locator('#stock-quantity-returned').fill('1');
  assert.ok((await returnForm.locator('#stock-original-issue').innerText()).includes('Issued '+issued+' ·'));
  const returnSaved = page.waitForResponse(r => r.url() === address + '/api/it-assets/return' && r.request().method() === 'POST');
  await returnForm.locator('[type="submit"]').click();
  assert.equal((await returnSaved).status(), 200);
  await page.waitForFunction(() => document.getElementById('stock-tab-inventory')?.getAttribute('aria-selected') === 'true');
  data = await stock();
  assert.equal(data.items.find(row => row.id === item.id).stateBalances.awaitingPreparation, 1);
  assert.equal(data.issues.find(row => row.id === issue.id).outstanding, 1);
  await page.locator('[data-stock-action="details"][data-id="' + item.id + '"]').last().click();
  const preparation = page.locator('#stock-preparation-form');
  await preparation.waitFor();
  await layout.measure(page,'readiness');
  await checkStockEdges('readiness');
  const heading = page.locator("#stock-item-details .section-heading");
  await heading.waitFor({state:'visible'});
  assert.deepEqual(await heading.evaluate(el => [getComputedStyle(el.querySelector('h2')).fontSize, getComputedStyle(el.querySelector('p')).fontSize, getComputedStyle(el).gap, getComputedStyle(el).marginBottom]), ['18px', '13px', '12px', '15px']);
  assert.equal(await heading.evaluate(el => getComputedStyle(el).flexWrap), 'wrap');
  assert.equal(await preparation.evaluate(form => form.checkValidity()), false);
  await preparation.locator('[name="cleanedWorking"]').check();
  await layout.measure(page,'preparation');
  await checkStockEdges('preparation');
  const prepared = page.waitForResponse(r => r.url() === address + '/api/it-assets/preparation' && r.request().method() === 'POST');
  await preparation.locator('[type="submit"]').click();
  assert.equal((await prepared).status(), 200);
  await preparation.waitFor({state: 'detached'});
  data = await stock();
  assert.equal(data.items.find(row => row.id === item.id).balances.readyToIssue, 2);
  assert.equal(data.items.find(row => row.id === item.id).balances.physicallyHeld, 4);
  // Write off the remaining issued unit without creating a false return.
  await page.locator('#stock-tab-writeoff').click();
  await page.locator('#stock-write-off-target').selectOption('issue:' + issue.id);
  await page.locator('#stock-write-off-reason').fill('Fictional damaged equipment');
  await layout.measure(page,'writeoff');
  const writtenOff = page.waitForResponse(r => r.url() === address + '/api/it-assets/write-off' && r.request().method() === 'POST');
  await page.locator('#stock-writeoff-form [type="submit"]').click();
  assert.equal((await writtenOff).status(), 200);
  await page.waitForFunction(() => document.getElementById('stock-tab-inventory')?.getAttribute('aria-selected') === 'true');
  data = await stock();
  assert.equal(data.items.find(row => row.id === item.id).stateBalances.writtenOff, 1);
  assert.equal(data.items.find(row => row.id === item.id).balances.physicallyHeld, 4);
  assert.equal(data.movements.filter(row => row.kind === 'returned').length, 1);
  // A correction previews later movement impacts without editing the original journal.
  const original = data.movements.find(row => row.kind === 'issued');
  await page.locator('#stock-tab-movements').click();
  await page.locator('[data-stock-action="correct-movement"][data-id="' + original.entryId + '"]').click();
  const correction = page.locator('#stock-correction-form');
  await correction.waitFor();
  const submit = correction.locator('[type="submit"]');
  assert.ok(await submit.isDisabled());
  await page.locator('#stock-correction-reason').fill('Fictional allocation record checked');
  await page.locator('#stock-corrected-quantity').fill('1');
  await page.waitForFunction(() => {
    const form = document.getElementById('stock-correction-form');
    return form?.dataset.previewCompleted && JSON.parse(form.dataset.previewCompleted).correctedQuantity === 1;
  });
  assert.ok(await submit.isDisabled());
  await layout.measure(page,'blocked');
  await page.locator('#stock-corrected-quantity').fill('3');
  await page.waitForFunction(() => {
    const form = document.getElementById('stock-correction-form');
    return form?.dataset.previewCompleted && JSON.parse(form.dataset.previewCompleted).correctedQuantity === 3;
  });
  assert.ok(await submit.isEnabled());
  await layout.measure(page,'preview');
  await checkStockEdges('correction');
  assert.deepEqual(await stock(), data);
  const corrected = page.waitForResponse(r => r.url() === address + '/api/it-assets/corrections' && r.request().method() === 'POST');
  await submit.click();
  assert.equal((await corrected).status(), 200);
  await page.waitForFunction(() => document.getElementById('stock-correction-details')?.textContent.includes('2 → 3'));
  const final = await stock();
  assert.equal(final.movements.find(row => row.entryId === original.entryId).quantity, 2);
  assert.equal(final.movements.find(row => row.entryId === original.entryId).effectiveQuantity, 3);
  assert.ok(await page.locator('#stock-correction-details h2').evaluate(el=>el===document.activeElement));

  // The correction-return workflow preserves the entered return on a failed
  // post-save refresh and requires a deliberate read before another write.
  await page.locator('#stock-tab-return').click();
  await page.locator('#stock-return-source').selectOption('stock:'+issue.id);
  await returnForm.locator('[name="returnNote"]').fill('Fictional retained return note');
  await page.locator('#stock-return-correction button').click();
  await correction.waitFor();
  await page.locator('#stock-corrected-quantity').fill('2');
  await page.locator('#stock-correction-reason').fill('Fictional corrected issue total');
  await page.waitForFunction(()=>document.getElementById('stock-correction-form')?.dataset.validatedPayload?.includes('"correctedQuantity":2'));
  const reportMatch=url=>url.pathname==='/api/it-assets/report';
  let reportReads=0;
  const rejectReport=route=>{reportReads++;return route.fulfill({status:503,json:{error:'Fictional post-correction report failure'}});};
  await page.route(reportMatch,rejectReport);
  const secondCorrection=page.waitForResponse(r=>r.url()===address+'/api/it-assets/corrections'&&r.request().method()==='POST');
  await submit.focus();await submit.press('Enter');
  assert.equal((await secondCorrection).status(),200);
  const reloadStock=page.locator('[data-stock-action="reload"]');
  await reloadStock.waitFor();await page.waitForFunction(()=>document.activeElement.matches('[data-stock-action="reload"]'));
  assert.equal(await returnForm.locator('[name="returnNote"]').inputValue(),'Fictional retained return note');
  assert.ok(await returnForm.locator('[type="submit"]').isDisabled());
  const beforeReload=await stock();
  assert.equal(beforeReload.movements.find(row=>row.entryId===original.entryId).effectiveQuantity,2);
  assert.equal(reportReads,1);
  await page.unroute(reportMatch,rejectReport);
  await reloadStock.press('Enter');
  await page.waitForFunction(()=>document.getElementById('stock-return-refresh')?.textContent.includes('no longer eligible'));
  assert.equal(await returnForm.locator('[name="returnNote"]').inputValue(),'Fictional retained return note');
  assert.equal(await page.locator('#stock-return-source').inputValue(),'');
  assert.ok(await page.locator('#stock-return-source').evaluate(el=>el===document.activeElement));
  assert.deepEqual(await stock(),beforeReload);
  console.log('Saved ordinary correction focuses reopened details; failed correction-return refresh focuses Reload Stock, explicit retry retains draft and rechecks eligibility without another write.');

  await checkUnmarkedUnits(page,stock,recipient);

  // Receive one ready workstation and verify the actual stock-to-Device draft.
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('it-assets'));
  await page.locator('#stock-tab-receive').click();
  await form.waitFor();
  await page.locator('#stock-category').selectOption({value: 'Desktop'});
  await page.locator('#stock-model').fill('Fictional Workstation');
  await form.locator('[name="itemsChecked"]').check();
  await form.locator('[name="conditionChecked"]').check();
  await page.locator('#stock-ready-quantity').fill('1');
  await form.locator('[type="submit"]').click();
  await form.waitFor({state: 'detached'});
  const beforeRegistration = await stock();
  const workstation = beforeRegistration.items.find(row => row.model === 'Fictional Workstation');
  assert.ok(workstation);
  assert.equal(workstation.balances.readyToIssue, 1);
  const beforePool=await state(page),previous=beforePool.subnets.find(s=>s.id==='net-0');
  const pool={...previous,dhcpPool:{mode:'custom',from:'10.0.10.100',to:'10.0.10.110'}};
  const poolResult=await context.request.post(address+'/api/ipam/subnets/save',{
    headers:{Origin:address,'X-CSRF-Token':session.csrf_token},data:{
      changes:[{collection:'subnets',id:previous.id,expected:previous,record:pool}],
      expectedVlans:beforePool.vlans.filter(v=>Number(v.vlanId)===Number(previous.vlan))}});
  assert.equal(poolResult.status(),200,await poolResult.text());
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  const inventoryBefore = await state(page);
  await page.evaluate(() => {switchTab('devices'); openDeviceModal();});
  const editor = page.locator('#device-editor-form');
  await editor.waitFor();
  // Loading the optional stock chooser must not turn a clean new Device into a changed draft.
  for(const [width,theme] of [[1440,'light'],[320,'dark']]){
    await page.setViewportSize({width,height:950});
    await page.evaluate(theme=>caffootSetTheme(theme),theme);
    await editor.locator('#device-get-from-stock').click();
    await editor.locator('#device-stock-selection:not([hidden])').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#modal-container').waitFor({state:'hidden'});
    assert.equal(await page.locator('#discard-dialog').count(),0);
    await page.evaluate(()=>openDeviceModal());
    await editor.waitFor();
    await editor.locator('#dev-name').fill('Fictional unsaved draft');
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Keep Editing',exact:true}).click();
    await editor.locator('#dev-name').fill('');
    await page.keyboard.press('Escape');
    await page.locator('#modal-container').waitFor({state:'hidden'});
    await page.evaluate(()=>openDeviceModal());
    await editor.waitFor();
  }
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(()=>caffootSetTheme('light'));
  await page.route('**/api/it-assets/device-sources',route=>route.abort('failed'));
  await editor.locator('#device-get-from-stock').click();
  await editor.getByText('Get From Stock is unavailable. Try loading compatible stock again.',{exact:true}).waitFor();
  await page.unroute('**/api/it-assets/device-sources');
  await editor.locator('#device-get-from-stock').click();
  await editor.locator('#device-stock-source').selectOption({value: String(workstation.id)});
  assert.equal(await editor.locator('#dev-type').inputValue(), 'Desktop');
  assert.equal(await editor.locator('#dev-type option:checked').innerText(), 'Workstation PC');
  assert.equal(await editor.locator('#dev-mount-type').inputValue(), 'Unknown');
  assert.equal(await editor.locator('#dev-mount-type option:checked').innerText(), 'Unknown');
  assert.equal(await editor.locator('#dev-model').inputValue(), 'Fictional Workstation');
  // A selected registration remains unsaved through a child editor and can be explicitly removed.
  await page.evaluate(()=>createSubnetFromDevice());
  await page.locator('form[data-form-action="subnet"]').waitFor();
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await editor.waitFor();
  assert.equal(await editor.evaluate(form=>form.stockRegistration.stockItemId),workstation.id);
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Keep Editing',exact:true}).click();
  await editor.locator('#device-clear-stock').click();
  assert.equal(await editor.evaluate(form=>form.stockRegistration),null);
  assert.equal(await editor.locator('#dev-model').inputValue(),'Fictional Workstation');
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Keep Editing',exact:true}).click();
  await editor.locator('#device-get-from-stock').click();
  await editor.locator('#device-stock-source').selectOption({value:String(workstation.id)});
  assert.deepEqual(await stock(), beforeRegistration);
  assert.deepEqual((await state(page)).devices, inventoryBefore.devices);
  await editor.locator('#dev-name').fill('Fictional Stock DHCP Workstation');
  await editor.locator('#dev-location').selectOption('Office');
  await page.locator('#device-form-tab-networking').click();
  await editor.locator('#dev-subnet').selectOption('net-0');
  await editor.locator('#dev-reservation').selectOption('dhcp');await editor.locator('#dev-ip').fill('10.0.10.105');
  page.once('dialog',dialog=>dialog.accept());
  const registration=page.waitForResponse(r=>r.url()===address+'/api/it-assets/register-device'&&r.request().method()==='POST');
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  assert.equal((await registration).status(),200);
  await page.locator('#modal-container').waitFor({state:'hidden'});
  const registered=await state(page),device=registered.devices.find(d=>d.name==='Fictional Stock DHCP Workstation');
  assert.ok(device);assert.equal(device.dhcpReservation,true);assert.equal(device.primaryIp,'10.0.10.105');
  assert.equal(registered.ipAllocations[device.primaryIp].deviceId,device.id);
  assert.equal(registered.ipAllocations[device.primaryIp].status,'DHCP Reservation');
  // Registration transfers unregistered quantity to one canonical held Ready
  // Device; it is not a physical issue. The aggregate Ready count stays unchanged.
  const registeredItem=(await stock()).items.find(row=>row.id===workstation.id);
  assert.equal(registeredItem.quantityStateBalances.ready,0);
  assert.equal(registeredItem.balances.readyToIssue,1);
  assert.equal(registeredItem.balances.physicallyHeld,workstation.balances.physicallyHeld);
  assert.equal(registeredItem.units.length,1);
  assert.equal(registeredItem.units[0].deviceLinked,true);
  assert.equal(registeredItem.units[0].ready,true);
  assert.equal(registeredItem.units[0].held,true);
  const sources=await context.request.get(address+'/api/it-assets/device-sources');
  assert.equal(sources.status(),200,await sources.text());
  assert.ok(!(await sources.json()).sources.some(source=>source.id===workstation.id));
  const beforeReissue=await stock(),reissueChoice=beforeReissue.reissueDevices.find(row=>row.deviceId===device.id);
  assert.equal(reissueChoice.category,'Desktop');
  const savedBeforeReissue=await state(page);
  await page.evaluate(()=>switchTab('it-assets'));
  await page.locator('#stock-tab-reissue').click();
  const reissue=page.locator('#stock-reissue-device');
  await reissue.locator('option[value="'+device.id+'"]').waitFor({state:'attached'});
  assert.equal(await reissue.locator('option[value="'+device.id+'"]').innerText(),device.name+' · Workstation PC');
  assert.deepEqual(await stock(),beforeReissue);
  assert.deepEqual(await state(page),savedBeforeReissue);
  console.log('Registered Workstation PC offers the public Reissue label with unchanged stored type and eligibility.');
  layout.finish();
}

async function checkDeviceMovementHistory({page,context,address,browser,tmp,python}) {
  const labels={registered:'Device Registered',issued:'Equipment Issued',reassigned:'Device Reassigned',returned:'Equipment Returned',readiness_changed:'Equipment Prepared',written_off:'Equipment Written Off'};
  for(const id of ['history-device','physical-history','poe-switch','department-device']) {
    const response=await context.request.get(address+'/api/equipment/assignments?deviceId='+id);
    assert.equal(response.status(),200);const data=await response.json();
    for(const width of [1440,390])for(const theme of ['light','dark']) {
      await page.setViewportSize({width,height:width===390?844:950});await page.evaluate(theme=>caffootSetTheme(theme),theme);
      await page.evaluate(id=>{switchTab('devices');openDeviceDetailView(id);selectDeviceDetailsTab('assigned');},id);
      const panel=page.locator('#device-details-panel-assigned');await panel.locator('.assignment-bar').waitFor();
      const region=panel.getByRole('region',{name:'Equipment Movement History',exact:true});
      if(!data.stockHistory.length)assert.equal(await region.count(),0);
      else {
        assert.deepEqual(await region.locator('th').allTextContents(),['Date','Movement','Device / Equipment','Quantity','Recorded By']);
        assert.deepEqual(await region.locator('tbody tr').evaluateAll(rows=>rows.map(r=>Array.from(r.cells).map(c=>c.textContent))),
          data.stockHistory.map(item=>[new Date(item.date).toLocaleDateString('en-GB'),labels[item.kind]||'Equipment Movement',item.name,String(item.quantity),item.actor]));
        assert.equal(await region.locator('th[scope="col"]').count(),5);
        await region.focus();await page.keyboard.press('ArrowRight');
        assert.ok(await region.evaluate(e=>document.activeElement===e));
        if(await region.evaluate(e=>e.scrollWidth>e.clientWidth))await page.waitForFunction(()=>document.querySelector('[aria-label="Equipment Movement History"]').scrollLeft>0);
        if(process.env.CAFFOOT_AXE_SOURCE) {
          await page.addScriptTag({path:process.env.CAFFOOT_AXE_SOURCE});
          const result=await page.evaluate(()=>axe.run('[aria-label="Equipment Movement History"]',{runOnly:['color-contrast']}));
          assert.deepEqual(result.violations,[]);assert.deepEqual(result.incomplete,[]);
        }
      }
      // Physical custody and department tables still use the original headings.
      if(data.history.length)assert.match(await panel.innerText(),/Physical Assignment History/);
      if(data.departmentChanges.length) {
        const departments=panel.locator('table').filter({has:page.locator('th',{hasText:/^Department$/})});
        await departments.waitFor({state:'attached'});
        assert.deepEqual(await departments.locator('th').allTextContents(),['Department','Date / Time','Change','Recorded By']);
      }
      await page.evaluate(()=>closeModal(true));
    }
  }
  // Exercise all published labels, escaping and source order without changing canonical data.
  const endpoint='**/api/equipment/assignments?deviceId=poe-switch';
  const original=await(await context.request.get(address+'/api/equipment/assignments?deviceId=poe-switch')).json();
  const movements=[...Object.keys(labels),'unknown'].map((kind,i)=>({kind,date:'2026-12-01',name:'Historical <equipment> '+i,quantity:i+1,actor:'Fictional <actor>'}));
  await page.route(endpoint,route=>route.fulfill({json:{...original,stockHistory:movements}}));
  await page.evaluate(()=>{openDeviceDetailView('poe-switch');selectDeviceDetailsTab('assigned');});
  const region=page.getByRole('region',{name:'Equipment Movement History',exact:true});await region.waitFor();
  assert.deepEqual(await region.locator('tbody tr td:nth-child(2)').allTextContents(),[...Object.values(labels),'Equipment Movement']);
  assert.deepEqual(await region.locator('tbody tr td:nth-child(3)').allTextContents(),movements.map(m=>m.name));
  assert.equal(await region.locator('equipment,actor').count(),0);
  await page.evaluate(()=>closeModal(true));await page.unroute(endpoint);
  const identities=JSON.parse(require('node:fs').readFileSync(require('node:path').join(tmp,'movement-sessions.json')));
  await page.setViewportSize({width:1440,height:950});await page.evaluate(()=>caffootSetTheme('light'));
  // Direct reassignment uses the same date feedback mapper and an existing guarded backend parser.
  await page.evaluate(()=>{switchTab('devices');openDeviceDetailView('history-device');selectDeviceDetailsTab('assigned');});
  await page.locator('[data-equipment-action="reassign-device"][data-id="history-device"]').click();
  const handover=page.locator('#stock-reissue-form');await handover.waitFor();
  const recipient=handover.locator('[name="recipientId"]');
  await recipient.locator('option[value="'+identities.staffId+'"]').waitFor({state:'attached'});
  await recipient.selectOption(identities.staffId);
  await handover.locator('[name="cleanedWorking"]').check();
  const prepared=handover.locator('[name="dataPreparationConfirmed"]');
  if(await prepared.count())await prepared.check();
  await handover.locator('[name="issueNote"]').fill('Fictional reassignment draft');
  const reassignedDate=handover.locator('.caffoot-uk-date-text');
  const visibleDate=await reassignedDate.inputValue();
  const before=python('import sqlite3,sys; print(chr(10).join(sqlite3.connect(sys.argv[1]).iterdump()))',[tmp+'/inventory.sqlite3']);
  const route='**/api/equipment/reassign';
  await page.route(route,request=>request.continue({postData:JSON.stringify({...request.request().postDataJSON(),handedOverOn:'2027-02-30'})}));
  const rejected=page.waitForResponse(r=>r.url()===address+'/api/equipment/reassign'&&r.request().method()==='POST');
  await handover.locator('[type="submit"]').click();
  const result=await rejected;assert.equal(result.status(),400);assert.equal((await result.json()).error,'Enter a valid Date Reassigned');
  const dateFeedback=handover.locator('#stock-field-error');await dateFeedback.waitFor();
  assert.equal(await dateFeedback.innerText(),'Enter a valid Date Reassigned');
  assert.equal(await reassignedDate.getAttribute('aria-invalid'),'true');
  assert.match(await reassignedDate.getAttribute('aria-describedby'),/\bstock-field-error\b/);
  assert.ok(await reassignedDate.evaluate(el=>el===document.activeElement));
  assert.equal(await reassignedDate.inputValue(),visibleDate);
  assert.equal(await handover.locator('[name="issueNote"]').inputValue(),'Fictional reassignment draft');
  assert.equal(await recipient.inputValue(),identities.staffId);
  assert.ok(await handover.locator('[name="cleanedWorking"]').isChecked());
  assert.equal(python('import sqlite3,sys; print(chr(10).join(sqlite3.connect(sys.argv[1]).iterdump()))',[tmp+'/inventory.sqlite3']),before);
  await page.unroute(route);
  if(process.env.CAFFOOT_VALIDATION_SCREENSHOTS)await page.locator('.equipment-dialog.stock-live').screenshot({animations:'disabled',path:process.env.CAFFOOT_VALIDATION_SCREENSHOTS+'/stock-date-reassigned-desktop-light.png'});
  await reassignedDate.fill('29/02/2024');await reassignedDate.press('Tab');
  assert.equal(await dateFeedback.count(),0);
  assert.equal(await handover.locator('[name="issueNote"]').inputValue(),'Fictional reassignment draft');
  await handover.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.getByRole('button',{name:'Discard Changes',exact:true}).click();
  await handover.waitFor({state:'hidden'});
  await page.evaluate(()=>closeModal(true));
  console.log('Stock: real Date Reassigned rejection focused and preserved the unchanged assignment and draft.');
  await page.evaluate(()=>switchTab('staff'));
  await page.locator('[data-staff-action="staff-details"][data-id="'+identities.staffId+'"]').click();
  const staff=page.locator('[data-equipment-staff]');await staff.locator('.staff-history-list').first().waitFor();
  assert.equal(await staff.getByRole('region',{name:'Equipment Movement History',exact:true}).count(),0);
  assert.ok(await staff.locator('.staff-history-list').count()>0);
  for(const name of ['movement-reader','movement-denied']) {
    const restricted=await browser.newContext({ignoreHTTPSErrors:true});
    await restricted.addCookies([{name:identities.cookie,value:identities[name],url:address}]);
    const result=await restricted.request.get(address+'/api/equipment/assignments?deviceId=history-device');
    assert.equal(result.status(),name==='movement-reader'?200:403);
    if(name==='movement-reader') {
      const data=await result.json();assert.equal(data.canAssign,false);assert.equal(data.canReturn,false);
      const view=await restricted.newPage();
      await view.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//,route=>route.abort());
      await view.goto(address+'/inventory');await view.locator('#app[aria-busy="false"]').waitFor();
      await view.evaluate(()=>{switchTab('devices');openDeviceDetailView('history-device');selectDeviceDetailsTab('assigned');});
      const panel=view.locator('#device-details-panel-assigned');await panel.getByRole('region',{name:'Equipment Movement History',exact:true}).waitFor();
      assert.equal(await panel.locator('button').count(),0);
    }
    await restricted.close();
  }
  console.log('Device movements: canonical ordinary/physical return, empty, source order, labels, escaped history, mobile keyboard scrolling, both themes and scoped contrast passed');
}
// A later keyboard focus must survive both the stock refresh and the reopened movement.
async function checkStockCorrectionNewerFocus({page,address,context}){
  const session=await (await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const enabled=await context.request.post(address+'/api/settings/features',{headers,data:{feature:'it_assets',enabled:true}});
  assert.equal(enabled.status(),200);
  const receipt=await context.request.post(address+'/api/it-assets/receive',{headers,data:{
    operationId:require('node:crypto').randomUUID(),item:{category:'Mouse',trackingMode:'quantity',manufacturer:'Fictional',model:'Fictional Focus Mouse',sharedSpecifications:{}},
    quantity:5,readyQuantity:0,receivedOn:new Date().toISOString().slice(0,10),checks:{itemsChecked:false,conditionChecked:false}
  }});
  assert.equal(receipt.status(),200,await receipt.text());
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>switchTab('it-assets'));await page.locator('#stock-report-days').waitFor();
  const tab=page.locator('#stock-tab-movements');await tab.click();
  await page.locator('[data-stock-action="correct-movement"]').first().click();
  const form=page.locator('#stock-correction-form');
  await form.locator('[name="correctedQuantity"]').fill('4');
  await form.locator('[name="correctionReason"]').fill('Fictional receipt correction');
  await page.waitForFunction(()=>document.getElementById('stock-correction-form')?.dataset.validatedPayload?.includes('"correctedQuantity":4'));
  let release,started,done,reads=0;
  const held=new Promise(r=>release=r),seen=new Promise(r=>started=r),finished=new Promise(r=>done=r);
  const reportMatch=url=>url.pathname==='/api/it-assets/report';
  const handler=async route=>{reads++;const response=await route.fetch();started();await held;await route.fulfill({response});done();};
  await page.route(reportMatch,handler);
  const submit=form.locator('[type="submit"]');
  const saved=page.waitForResponse(r=>r.url()===address+'/api/it-assets/corrections'&&r.request().method()==='POST');
  await submit.focus();await submit.press('Enter');assert.equal((await saved).status(),200);await seen;
  await tab.focus();release();await finished;
  await page.waitForFunction(()=>document.getElementById('stock-correction-details')?.textContent.includes('5 → 4'));
  assert.ok(await tab.evaluate(el=>el===document.activeElement));
  assert.equal(reads,1);
  const data=await (await context.request.get(address+'/api/it-assets/stock')).json();
  assert.ok(data.movements.some(row=>row.kind==='received'&&row.quantity===5&&row.effectiveQuantity===4));
  await page.unroute(reportMatch,handler);
  console.log('Delayed post-correction refresh and reopened movement retain newer Movement History focus; one saved correction.');
}

async function prepareSwitchMovements(session) {
  session.python(require('node:fs').readFileSync(require('node:path').join(__dirname,'../fixtures/switch_movement_inventory.py'),'utf8'),[session.tmp,session.credentials.secret]);
}

module.exports.checkStock = checkStock;
if (require.main === module) run(checkStockInitialRecovery).then(()=>run(checkStockDelayedRecovery,{prepare:prepareSwitchMovements})).then(()=>run(checkStockWorkflowRecovery,{prepare:prepareSwitchMovements})).then(()=>run(checkStockReadinessFeedback)).then(()=>run(session=>checkStockReadinessFeedback(session,true))).then(()=>run(checkStock)).then(()=>run(checkStockCorrectionNewerFocus)).then(()=>run(checkDeviceMovementHistory,{prepare:prepareSwitchMovements})).catch(error => {console.error(error); process.exitCode = 1;});

module.exports.checkDeviceMovementHistory=checkDeviceMovementHistory;

module.exports.checkStockReadinessFeedback=checkStockReadinessFeedback;

module.exports.checkStockInitialRecovery=checkStockInitialRecovery;
module.exports.checkStockWorkflowRecovery=checkStockWorkflowRecovery;

module.exports.checkStockDelayedRecovery=checkStockDelayedRecovery;

module.exports.checkStockCorrectionNewerFocus=checkStockCorrectionNewerFocus;
