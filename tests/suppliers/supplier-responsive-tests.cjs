// Keep existing Supplier actions reachable while the viewport and local tables change size.
const assert=require('node:assert/strict');
const {run}=require('../fixtures/browser-session.cjs');

async function checkSupplierResponsive({page,context,address}){
  const session=await (await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const feature=await context.request.post(address+'/api/settings/features',{headers,data:{feature:'suppliers',enabled:true}});
  assert.equal(feature.status(),200,await feature.text());
  const post=async payload=>{
    const response=await context.request.post(address+'/api/suppliers',{headers,data:payload});
    assert.equal(response.status(),200,await response.text());
    return response.json();
  };
  const categories={};
  for(const kind of ['category','issue-category']){
    const key=kind==='category'?'categories':'issueCategories';
    const activeName='Fictional Active '+kind,inactiveName='Fictional Retained '+kind;
    const first=await post({operation:kind+'.save',data:{name:activeName}});
    const second=await post({operation:kind+'.save',data:{name:inactiveName}});
    const active=first[key].find(c=>c.name===activeName),inactive=second[key].find(c=>c.name===inactiveName);
    await post({operation:kind+'.archive',recordId:inactive.id,revision:inactive.revision,data:{confirmed:true}});
    categories[kind]={active,inactive};
  }
  const company=await post({operation:'supplier.save',data:{
    name:'Fictional Harbour View Supplier',website:'',description:'',address:{address:'',city:'York',postcode:'',country:'United Kingdom'},
    categoryIds:[categories.category.active.id],contacts:[{name:'Fictional Harbour Contact',role:'Support',phones:[],emails:[],companyWide:true}]
  }});
  const id=company.id;
  const routes={directory:'#suppliers',global:'#purchasing/issues',individual:'#suppliers/'+id+'/notes/issues',dashboard:'#purchasing',
    locations:'#suppliers/'+id+'/locations',contacts:'#suppliers/'+id+'/contacts',notes:'#suppliers/'+id+'/notes',equipment:'#suppliers/'+id+'/equipment'};
  const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const size=width=>page.setViewportSize({width,height:width===1440?950:844});
  const root=page.locator('#main-content .supplier-live');
  const dialog=page.locator('[data-supplier-dialog]');
  const pageCases=[],categoryCases=[],otherActions=[],contrastCases=[];
  async function open(hash,width,theme){
    await size(width);
    await page.goto('about:blank');await page.goto(address+'/inventory'+hash);
    await page.locator('#app[aria-busy="false"]').waitFor();
    await page.evaluate(theme=>caffootSetTheme(theme),theme);
    await root.locator('#supplier-page-heading').waitFor();
    // Wait for the real permitted response, not the loading header.
    await root.locator('.stock-panel,.purchasing-dashboard').first().waitFor();
    await settle();
  }
  const ratio=(a,b)=>{
    const lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(c=>c/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((total,c,i)=>total+c*[.2126,.7152,.0722][i],0);
    return (Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
  };
  async function actionMeasurement(action){
    return action.evaluate(el=>{
      const b=el.getBoundingClientRect(),scroller=el.closest('.device-table-scroll'),r=scroller?.getBoundingClientRect();
      const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2),css=getComputedStyle(el);
      const surface=node=>{for(;node;node=node.parentElement){const colour=getComputedStyle(node).backgroundColor;if(colour!=='rgba(0, 0, 0, 0)')return colour;}return 'rgb(255, 255, 255)';};
      return {name:el.innerText.trim(),left:b.left,right:b.right,top:b.top,bottom:b.bottom,viewport:innerWidth,height:innerHeight,
        regionLeft:r?.left,regionRight:r?.right,scroll:scroller?.scrollLeft,scrollMax:scroller?scroller.scrollWidth-scroller.clientWidth:null,
        hit:el.contains(hit),focused:el===document.activeElement,focusVisible:el.matches(':focus-visible'),outline:parseFloat(css.outlineWidth),outlineStyle:css.outlineStyle,
        text:css.color,background:surface(el),outlineColour:css.outlineColor,adjacent:surface(el.parentElement),opacity:css.opacity};
    });
  }
  async function assertAction(action,label){
    const m=await actionMeasurement(action);
    const context=label+' '+JSON.stringify(m);
    assert.ok(m.focused&&m.focusVisible&&m.hit,context+' actual keyboard focus and centre hit');
    assert.ok(m.left>=-.5&&m.right<=m.viewport+.5&&m.top>=-.5&&m.bottom<=m.height+.5,context+' in viewport');
    if(m.regionLeft!==undefined)assert.ok(m.left>=m.regionLeft-.5&&m.right<=m.regionRight+.5,context+' inside local table scroll region');
    const textRatio=ratio(m.text,m.background),focusRatio=ratio(m.outlineColour,m.adjacent);
    assert.equal(m.opacity,'1',context+' opaque');
    assert.ok(textRatio>=4.5&&m.outline>0&&m.outlineStyle!=='none'&&focusRatio>=3,context+' visible contrast');
    return {...m,textRatio,focusRatio};
  }
  async function focusByKeyboard(action){
    await action.waitFor();await action.focus();await page.keyboard.press('Shift+Tab');await page.keyboard.press('Tab');await settle();
  }
  async function verifyPage(label,checkHeader=true){
    const geometry=await root.evaluate(el=>{
      const region=[...el.querySelectorAll('.device-table-scroll')].map(e=>{const b=e.getBoundingClientRect();return {left:b.left,right:b.right,scroll:e.scrollWidth,client:e.clientWidth,overflow:getComputedStyle(e).overflowX};});
      const header=[...el.querySelectorAll('.section-page-header .record-page-actions button')].map(e=>{const b=e.getBoundingClientRect();return {name:e.innerText,left:b.left,right:b.right};});
      return {width:innerWidth,root:document.documentElement.scrollWidth,body:document.body.scrollWidth,scrollX:window.scrollX,header,region};
    });
    assert.ok(geometry.root<=geometry.width&&geometry.body<=geometry.width&&geometry.scrollX===0,label+' no page overflow '+JSON.stringify(geometry));
    for(const bounds of geometry.header)assert.ok(bounds.left>=0&&bounds.right<=geometry.width,label+' header action '+JSON.stringify(bounds));
    for(const region of geometry.region)assert.ok(region.left>=0&&region.right<=geometry.width&&['auto','scroll'].includes(region.overflow),label+' local scroll '+JSON.stringify(region));
    for(const scroller of await root.locator('.device-table-scroll').all()){
      const scroll=await scroller.evaluate(e=>{
        // The stable desktop scrollbar gutter is outside the document's layout box.
        const root=document.documentElement;
        const width=root.getBoundingClientRect().width;
        const max=e.scrollWidth-e.clientWidth;
        e.scrollLeft=max;
        const reached=e.scrollLeft,during=root.scrollWidth;
        e.scrollLeft=0;
        return {max,reached,width,during,after:root.scrollWidth,pageX:window.scrollX};
      });
      assert.ok(scroll.max<=0||scroll.reached>=scroll.max-1,label+' wide table actually scrolls locally');
      assert.equal(geometry.root,scroll.width,label+' page fills the available layout width');
      assert.equal(scroll.during,scroll.width,label+' table scroll does not widen page');
      assert.equal(scroll.after,scroll.width,label+' reset preserves the page width');
      assert.equal(scroll.pageX,0,label+' only the table moves');
    }
    if(checkHeader)for(const action of await root.locator('.section-page-header .record-page-actions button').all()){
      await action.scrollIntoViewIfNeeded();await focusByKeyboard(action);await assertAction(action,label+' header');
    }
    pageCases.push({label,...geometry});console.log('Supplier page '+label+' '+JSON.stringify(geometry));
  }
  async function axeContrast(scope,label){
    await page.addScriptTag({path:process.env.CAFFOOT_AXE_SOURCE||require.resolve('axe-core/axe.min.js')});
    const results=await page.evaluate(scope=>axe.run(scope,{runOnly:['color-contrast']}),scope);
    assert.deepEqual(results.violations,[],label+' text contrast violations');
    contrastCases.push({label,passes:results.passes.length,incomplete:results.incomplete.length});
    console.log('Supplier axe '+label+': '+results.passes.length+' passing rules, '+results.incomplete.length+' incomplete.');
    for(const review of results.incomplete)console.log('Manual contrast review '+JSON.stringify(review.nodes.map(node=>({target:node.target,summary:node.failureSummary}))));
  }
  // The page itself must fit for fresh entry and resize with empty and real issue rows.
  for(const populated of [false,true]){
    if(populated)await post({operation:'issue.save',supplierId:id,revision:company.revision,data:{
      title:'Fictional delivery issue with a meaningful title',description:'Delivery was incomplete.',categoryId:categories['issue-category'].active.id,contactIds:company.contacts.map(c=>c.id)
    }});
    for(const theme of ['light','dark'])for(const route of ['global','individual']){
      for(const width of [1440,390,320]){
        await open(routes[route],width,theme);
        const rows=root.locator('#supplier-issue-rows');
        if(populated)await rows.getByText('Fictional delivery issue with a meaningful title',{exact:true}).waitFor();
        else await rows.getByText('No Issues Match These Filters',{exact:true}).waitFor();
        await verifyPage(route+' '+(populated?'populated':'empty')+' fresh '+width+'/'+theme);
        if(width===320&&route==='global')await axeContrast('#main-content .supplier-live',route+' '+(populated?'populated':'empty')+' 320/'+theme);
        if(width===1440)for(const narrow of [390,320]){
          await size(narrow);await settle();await verifyPage(route+' '+(populated?'populated':'empty')+' resized '+narrow+'/'+theme);
        }
      }
    }
  }
  // Use the real dashboard navigation as well as direct entry: the Issues list
  // must use the same styled filter and table as the individual Supplier list.
  for(const theme of ['light','dark']){
    await open(routes.dashboard,320,theme);
    await root.getByRole('button',{name:'View All Supplier Issues',exact:true}).click();
    await root.locator('#supplier-issue-rows').getByText('Fictional delivery issue with a meaningful title',{exact:true}).waitFor();
    assert.equal(await root.locator('.device-toolbar').evaluate(e=>getComputedStyle(e).display),'grid');
    assert.equal(await root.locator('.device-filter select').first().evaluate(e=>getComputedStyle(e).height),'43px');
    assert.equal(await root.locator('.device-table-card').evaluate(e=>getComputedStyle(e).borderTopLeftRadius),'15px');
    assert.equal(await root.locator('.device-name').first().evaluate(e=>getComputedStyle(e).display),'block');
    await verifyPage('dashboard to Supplier Issues 320/'+theme);
    await root.getByRole('button',{name:'Back To Purchasing Dashboard',exact:true}).click();
    await root.locator('.purchasing-dashboard').waitFor();
    assert.equal(await root.locator('.purchasing-recent .device-table').evaluate(e=>getComputedStyle(e).display),'block');
  }
  // Shared Supplier pages keep their existing tables and dashboard card arrangement.
  for(const theme of ['light','dark'])for(const width of [1440,390,320]){
    for(const route of ['directory','locations','contacts','notes','equipment','dashboard']){
      await open(routes[route],width,theme);await verifyPage(route+' fresh '+width+'/'+theme);
      if(route==='dashboard'&&width<=560)assert.equal(await root.locator('.purchasing-recent .device-table').evaluate(e=>getComputedStyle(e).display),'block');
    }
  }
  for(const width of [561,580,600]){
    await open(routes.dashboard,width,'light');await verifyPage('dashboard recent table boundary '+width);
    assert.equal(await root.locator('.purchasing-recent .device-table').evaluate(e=>getComputedStyle(e).display),'table');
  }
  const managers=[['directory','category','categories'],['global','issue-category','issue-categories'],['individual','issue-category','issue-categories']];
  for(const [route,kind,openAction] of managers){
    const choices=categories[kind];
    const specs=[[choices.active,'-form'],[choices.active,'.archive'],[choices.inactive,'-form'],[choices.inactive,'.reactivate']];
    for(const theme of ['light','dark']){
      for(const width of [1440,390,320]){
        await open(routes[route],width,theme);
        await root.locator('[data-supplier-action="'+openAction+'"]').click();await dialog.waitFor();
        for(const [item,action] of specs){
          const button=dialog.locator('[data-supplier-action="'+kind+action+'"][data-id="'+item.id+'"]');
          await focusByKeyboard(button);
          const fresh=await assertAction(button,route+'/category '+width+'/'+theme+' '+action);
          categoryCases.push({route,theme,width,action,phase:'fresh',...fresh});
          if(width===390){
            await size(320);await settle();
            const resized=await assertAction(button,route+'/category resize 390→320/'+theme+' '+action);
            categoryCases.push({route,theme,width:320,action,phase:'resize',...resized});
            await page.keyboard.press('Shift+Tab');await page.keyboard.press('Tab');await settle();
            await assertAction(button,route+'/category Shift+Tab/Tab after resize '+theme+' '+action);
            await size(390);await settle();
          }
        }
        console.log('Supplier category '+route+' '+width+'/'+theme+': four focused actions checked'+(width===390?', including resize and reverse navigation.':'.'));
        if(width===320)await axeContrast('[data-supplier-dialog]',route+' category manager 320/'+theme);
        await dialog.getByRole('button',{name:'Close',exact:true}).click();await dialog.waitFor({state:'detached'});
      }
    }
  }
  // Ordinary shared table actions must not lose their place after a resize.
  for(const theme of ['light','dark'])for(const route of ['directory','locations','contacts','individual','global','dashboard']){
    await open(routes[route],390,theme);
    const action=root.locator('.device-table tbody tr button[data-supplier-action]').last();
    await focusByKeyboard(action);await assertAction(action,route+' row action before resize '+theme);
    await size(320);await settle();const result=await assertAction(action,route+' row action after resize '+theme);
    otherActions.push({route,theme,...result});
    console.log('Supplier '+route+' row action visible and reachable after resize in '+theme+'.');
  }
  // Exercise the existing real category actions using the focused button after resize.
  async function categoryState(kind){
    const response=await context.request.get(address+(kind==='category'?'/api/suppliers':'/api/suppliers/issues'));
    assert.equal(response.status(),200);const body=await response.json();
    return body[kind==='category'?'categories':'issueCategories'];
  }
  for(const [route,kind,openAction] of [managers[0],managers[2]]){
    const {active,inactive}=categories[kind];
    async function activate(item,action){
      await open(routes[route],390,'light');await root.locator('[data-supplier-action="'+openAction+'"]').click();await dialog.waitFor();
      const control=dialog.locator('[data-supplier-action="'+kind+action+'"][data-id="'+item.id+'"]');
      await focusByKeyboard(control);await size(320);await settle();await assertAction(control,kind+' real action '+action);
      await page.keyboard.press('Enter');await dialog.locator('form').waitFor();
    }
    async function closeReturnedManager(){
      await dialog.getByRole('heading',{name:kind==='category'?'Manage Supplier Categories':'Manage Issue Categories',exact:true}).waitFor();
      await dialog.getByRole('button',{name:'Close',exact:true}).click();
      await dialog.waitFor({state:'detached'});
    }
    const newName=active.name+' Renamed';
    await activate(active,'-form');await dialog.locator('#supplier-name').fill(newName);
    let saved=page.waitForResponse(r=>r.url()===address+'/api/suppliers'&&r.request().method()==='POST');
    await dialog.getByRole('button',{name:'Save Category',exact:true}).click();assert.equal((await saved).status(),200);
    await closeReturnedManager();
    assert.equal((await categoryState(kind)).find(c=>c.id===active.id).name,newName);
    await activate(active,'.archive');
    saved=page.waitForResponse(r=>r.url()===address+'/api/suppliers'&&r.request().method()==='POST');
    await dialog.getByRole('button',{name:kind==='category'?'Archive Supplier Category':'Retire Issue Category',exact:true}).click();
    assert.equal((await saved).status(),200);await closeReturnedManager();
    assert.equal((await categoryState(kind)).find(c=>c.id===active.id).archived,true);
    await activate(inactive,'.reactivate');
    saved=page.waitForResponse(r=>r.url()===address+'/api/suppliers'&&r.request().method()==='POST');
    await dialog.getByRole('button',{name:kind==='category'?'Reactivate Supplier Category':'Reactivate Issue Category',exact:true}).click();
    assert.equal((await saved).status(),200);await closeReturnedManager();
    assert.equal((await categoryState(kind)).find(c=>c.id===inactive.id).archived,false);
    const persisted=await (await context.request.get(address+'/api/suppliers/'+id)).json();
    assert.ok(persisted.categoryIds.includes(categories.category.active.id));
    assert.ok(persisted.issues.some(issue=>issue.categoryId===categories['issue-category'].active.id));
    console.log('Actual '+kind+' Rename, '+(kind==='category'?'Archive':'Retire')+' and Reactivate saved after keyboard resize; original category identity and relationships retained.');
  }
  console.log('Supplier responsive evidence '+JSON.stringify({pageCases:pageCases.length,categoryFresh:categoryCases.filter(x=>x.phase==='fresh').length,categoryResize:categoryCases.filter(x=>x.phase==='resize').length,otherActions:otherActions.length,axe:contrastCases,minimumText:Math.min(...categoryCases.map(x=>x.textRatio)),minimumOutline:Math.min(...categoryCases.map(x=>x.focusRatio))}));
}
if(require.main===module)run(checkSupplierResponsive).catch(error=>{console.error(error);process.exitCode=1;});
module.exports.checkSupplierResponsive=checkSupplierResponsive;
