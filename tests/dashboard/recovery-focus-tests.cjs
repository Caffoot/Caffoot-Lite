// Exercise the existing explicit read recoveries, including delayed replies.
const assert=require('node:assert/strict');
const {run}=require('../fixtures/browser-session.cjs');

async function checkRecoveryFocus({page,context,address}) {
  const session=await (await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  for(const feature of ['suppliers','it_assets']){
    const response=await context.request.post(address+'/api/settings/features',{headers,data:{feature,enabled:true}});
    assert.equal(response.status(),200,await response.text());
  }
  const created=await context.request.post(address+'/api/suppliers',{headers,data:{operation:'supplier.save',data:{
    name:'Fictional Recovery Supplier',website:'',description:'',address:{address:'',city:'',postcode:'',country:'United Kingdom'},categoryIds:[]
  }}});
  assert.equal(created.status(),200,await created.text());
  const supplier=(await created.json()).id;
  assert.ok(supplier);
  const go=tab=>page.evaluate(tab=>switchTab(tab),tab);
  const reloadPage=async()=>{await page.goto(address+'/inventory#dashboard');await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();};
  const cases=[
    ['Staff Members','/api/staff-members',()=>go('staff'),'[data-staff-action="directory-retry"]','.staff-live h1',true],
    ['Departments','/api/departments',()=>go('departments'),'[data-staff-action="directory-retry"]','.staff-live h1',true],
    ['My Equipment','/api/my-equipment',()=>go('equipment'),'[data-equipment-retry]','#my-equipment-search'],
    ['Supplier Directory','/api/suppliers',()=>go('suppliers'),'[data-supplier-action="retry"]','#supplier-page-heading'],
    ['Supplier Details','/api/suppliers/'+supplier,async()=>{await go('suppliers');await page.locator('[data-supplier-action="open"]').first().click();},'[data-supplier-action="retry"]','#supplier-page-heading'],
    ['Purchasing Dashboard','/api/suppliers/dashboard',()=>go('purchasing'),'[data-supplier-action="retry"]','#supplier-page-heading'],
    ['Supplier Issues','/api/suppliers/issues',async()=>{await go('purchasing');await page.locator('[data-supplier-action="all-issues"]').first().click();},'[data-supplier-action="retry"]','#supplier-page-heading'],
    ['Email Templates','/api/settings/email-templates',async()=>{await go('settings');await page.locator('[data-action="select-settings-tab"][data-tab="email-templates"]').click();},'#email-template-retry','#email-editor-tab'],
    ['Loaded Stock','/api/it-assets/report',async()=>{await go('it-assets');await page.locator('#stock-report-days').waitFor();await page.locator('#stock-report-days').selectOption('90');},'[data-stock-action="reload"]','#stock-tab-overview']
  ];
  async function measureFocus(locator){
    const measurement=await locator.evaluate(el=>{
      const surface=node=>{for(;node;node=node.parentElement){const colour=getComputedStyle(node).backgroundColor;if(colour!=='rgba(0, 0, 0, 0)')return colour;}return 'rgb(255, 255, 255)';};
      const css=getComputedStyle(el);
      return {text:css.color,background:surface(el),outline:css.outlineColor,width:parseFloat(css.outlineWidth),adjacent:surface(el.parentElement),style:css.outlineStyle};
    });
    const lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(c=>c/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
    const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
    assert.ok(measurement.width>0&&measurement.style!=='none'&&ratio(measurement.outline,measurement.adjacent)>=3,JSON.stringify(measurement));
    assert.ok(ratio(measurement.text,measurement.background)>=4.5,JSON.stringify(measurement));
    return {text:ratio(measurement.text,measurement.background),outline:ratio(measurement.outline,measurement.adjacent)};
  }
  async function keyboard(locator){
    await locator.waitFor();await locator.scrollIntoViewIfNeeded();
    assert.ok(await locator.evaluate(el=>{const b=el.getBoundingClientRect();return b.width>0&&b.height>0&&el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));}),'Retry action reachable');
    await locator.focus();await page.keyboard.press('Shift+Tab');await page.keyboard.press('Tab');
    assert.ok(await locator.evaluate(el=>el===document.activeElement&&el.matches(':focus-visible')),'Visible keyboard focus');
    const measured=await measureFocus(locator);
    await page.keyboard.press('Enter');return measured;
  }
  async function exercise(entry,width,theme,late=false){
    const [name,path,open,selector,recovered,early]=entry;
    await page.setViewportSize({width,height:width===1440?950:844});
    let reads=0,stockReads=0,release,started,finished;
    const startedRead=new Promise(r=>started=r),hold=new Promise(r=>release=r),done=new Promise(r=>finished=r);
    const match=url=>url.pathname===path;
    const track=request=>{if(new URL(request.url()).pathname==='/api/it-assets/stock')stockReads++;};
    page.on('request',track);
    const handler=async route=>{
      if(route.request().method()!=='GET')return route.continue();
      reads++;
      const initial=name==='Loaded Stock'?1:0;
      if(name==='Loaded Stock'&&reads===1){await route.continue();return;}
      if(reads<=initial+2){await route.fulfill({status:503,json:{error:'Fictional recovery read failure'}});return;}
      if(late){started();await hold;}
      await route.continue();finished();
    };
    try{
      if(early)await page.route(match,handler);
      await reloadPage();
      await page.evaluate(theme=>caffootSetTheme(theme),theme);
      if(!early)await page.route(match,handler);
      await open();
      const retry=page.locator(selector);
      await retry.waitFor();const initial=name==='Loaded Stock'?2:1;
      assert.equal(reads,initial,name+' first read count');
      const failedReply=page.waitForResponse(response=>new URL(response.url()).pathname===path&&response.status()===503);
      const initialFocus=await keyboard(retry);
      await (await failedReply).finished();
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      await page.waitForFunction(({selector})=>{const el=document.querySelector(selector);return el&&!el.disabled&&!el.hidden&&el===document.activeElement;},{selector});
      assert.equal(reads,initial+1,name+' repeated failure is one read');
      const repeatedFocus=await keyboard(retry);
      if(late){
        await startedRead;
        await go('dashboard');
        const newer=page.locator('#dashboard-tab-overview');
        await newer.focus();
        await page.evaluate(()=>{window.recoveryDashboard=document.querySelector('#main-content').firstElementChild;});
        release();await done;await page.waitForTimeout(350);
        assert.ok(await newer.evaluate(el=>el===document.activeElement),name+' newer focus');
        assert.ok(await page.evaluate(()=>window.recoveryDashboard===document.querySelector('#main-content').firstElementChild),name+' no late redraw');
        await go(name==='Staff Members'?'staff':name==='Departments'?'departments':'dashboard');
        if(early)await page.locator(recovered).waitFor();
      }else{
        await page.waitForFunction(selector=>document.activeElement.matches(selector),recovered);
        assert.equal(await retry.isVisible(),false);
        assert.ok(await page.locator(recovered).evaluate(el=>el===document.activeElement&&el.getClientRects().length>0),name+' meaningful focus');
        const resultFocus=await measureFocus(page.locator(recovered));
        console.log(name+' focus ratios '+width+'/'+theme+': '+JSON.stringify({initialFocus,repeatedFocus,resultFocus}));
      }
      if(name==='Loaded Stock')assert.equal(stockReads,reads,'Stock reads remain paired');
      assert.equal(reads,initial+2,name+' successful retry is one read');
      console.log(name+' '+width+'/'+theme+(late?' delayed reply preserves Dashboard':' repeated failure and success retain keyboard focus')+'; reads '+reads);
    }finally{release();await page.unroute(match,handler);page.off('request',track);}
  }
  for(const entry of cases){
    for(const width of [1440,390,320])for(const theme of ['light','dark'])await exercise(entry,width,theme);
    await exercise(entry,390,'light',true);
  }

  await reloadPage();await go('suppliers');
  const supplierOpen=page.locator('[data-supplier-action="open"]').first();await supplierOpen.waitFor();
  let releaseSupplier,startedSupplier,doneSupplier;
  const holdSupplier=new Promise(r=>releaseSupplier=r),seenSupplier=new Promise(r=>startedSupplier=r),finishedSupplier=new Promise(r=>doneSupplier=r);
  const detailMatch=url=>url.pathname==='/api/suppliers/'+supplier;
  const lateSupplier=async route=>{startedSupplier();await holdSupplier;await route.continue();doneSupplier();};
  await page.route(detailMatch,lateSupplier);
  await supplierOpen.focus();await supplierOpen.press('Enter');await seenSupplier;
  const nav=page.locator('#sidebar [data-tab="dashboard"]');await nav.focus();
  releaseSupplier();await finishedSupplier;
  await page.locator('#supplier-page-heading').filter({hasText:'Fictional Recovery Supplier'}).waitFor();
  assert.ok(await nav.evaluate(el=>el===document.activeElement));
  await page.unroute(detailMatch,lateSupplier);
  console.log('Ordinary Supplier detail read shares recovery focus ownership and retains newer navigation focus.');
  // Leaving and returning starts a newer Supplier request. A rejected older read
  // must not replace the successfully reopened details.
  await go('suppliers');await supplierOpen.waitFor();
  let releaseOld,oldStarted,oldDone,detailReads=0;
  const holdOld=new Promise(r=>releaseOld=r),seenOld=new Promise(r=>oldStarted=r),finishedOld=new Promise(r=>oldDone=r);
  const superseded=async route=>{
    if(++detailReads===1){oldStarted();await holdOld;await route.fulfill({status:503,json:{error:'Fictional superseded Supplier read'}});oldDone();}
    else await route.continue();
  };
  await page.route(detailMatch,superseded);
  await supplierOpen.focus();await supplierOpen.press('Enter');await seenOld;
  await go('dashboard');await go('suppliers');await supplierOpen.waitFor();
  await supplierOpen.focus();await supplierOpen.press('Enter');
  const returned=page.locator('#supplier-page-heading').filter({hasText:'Fictional Recovery Supplier'});
  await returned.waitFor();await returned.focus();
  releaseOld();await finishedOld;await page.waitForTimeout(250);
  assert.ok(await returned.evaluate(el=>el===document.activeElement));
  assert.equal(await page.getByText('Fictional superseded Supplier read',{exact:true}).count(),0);
  assert.equal(detailReads,2);await page.unroute(detailMatch,superseded);
  console.log('Superseded Supplier response cannot replace the reopened view.');

  await reloadPage();await go('it-assets');await page.locator('#stock-report-days').waitFor();
  let release,started,done,reads=0;
  const held=new Promise(r=>release=r),seen=new Promise(r=>started=r),finished=new Promise(r=>done=r);
  const reportMatch=url=>url.pathname==='/api/it-assets/report';
  const handler=async route=>{
    reads++;if(reads===1)return route.fulfill({status:503,json:{error:'Fictional report failure'}});
    started();await held;await route.continue();done();
  };
  await page.route(reportMatch,handler);
  await page.locator('#stock-report-days').selectOption('90');
  const retry=page.locator('[data-stock-action="reload"]');await retry.waitFor();await keyboard(retry);await seen;
  await page.locator('#stock-tab-receive').click();
  const model=page.locator('#stock-model');await model.fill('Fictional newer receipt draft');
  await page.evaluate(()=>{window.newStockForm=document.querySelector('#stock-receipt-form');});
  release();await finished;await page.waitForTimeout(300);
  assert.ok(await model.evaluate(el=>el===document.activeElement));
  assert.equal(await model.inputValue(),'Fictional newer receipt draft');
  assert.ok(await page.evaluate(()=>window.newStockForm===document.querySelector('#stock-receipt-form')));
  assert.equal(reads,2);await page.unroute(reportMatch,handler);
  await page.locator('#stock-tab-overview').click();
  await page.getByRole('button',{name:'Discard Changes',exact:true}).click();
  await page.locator('#stock-report-days').waitFor();
  assert.equal(await page.locator('#stock-report-days').inputValue(),'30');
  console.log('Loaded Stock delayed retry leaves the newer receipt draft and its focus intact, without mixing report periods.');
}
if(require.main===module)run(checkRecoveryFocus).catch(error=>{console.error(error);process.exitCode=1;});
module.exports.checkRecoveryFocus=checkRecoveryFocus;
