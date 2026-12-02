// Check the approved rack, verification, recovery and branding changes with fictional data.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async({page,context,out})=>{
 const address='https://127.0.0.1:8080',results=[],errors=[];
 const captureRacks=process.env.CAFFOOT_RACK_REUSE_CAPTURES!=='1';
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(address+'/inventory');await page.locator('#app[aria-busy="false"]').waitFor();await page.bringToFront();
 await page.evaluate(async()=>{
  const session=await(await fetch('/api/session')).json();
  for(const face of ['front','rear'])for(const record of [
   {id:'horizontal-'+face,name:'Fictional Panel',type:'blank',heightU:2,startU:30,rackId:'rack-0',face},
   {id:'vertical-'+face,name:'Fictional 0U',type:'pdu_vertical',heightU:8,startU:10,rackId:'rack-0',face,side:'left'},
   {id:'right-'+face,name:'Fictional Right PDU',type:'pdu_vertical',heightU:4,startU:26,rackId:'rack-0',face,side:'right'},
   {id:'blocker-'+face,name:'Fictional Rail Blocker',type:'cable_vertical',heightU:8,startU:30,rackId:'rack-0',face,side:'left'}
  ]){
   const response=await fetch('/api/inventory/record/save',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':session.csrf_token},body:JSON.stringify({collection:'rackAccessories',id:record.id,record})});
   assertResponse(response);
  }
  function assertResponse(response){if(!response.ok)throw Error('Unable to seed fictional rack accessory');}
 });
 await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();await page.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important}'});
 for(const [width,height] of [[1440,950],[1280,800],[390,844],[320,700]])for(const dark of [false,true])for(const face of ['front','rear']){
  await page.setViewportSize({width,height});
  await page.evaluate(({dark,face})=>{caffootSetTheme(dark?'dark':'light');switchTab('racks');selectedRackId='rack-0';activeRackFace=face;v13RackSection='inventory';v13RackDetailOpen=true;renderContent();}, {dark,face});
  const rails=await page.evaluate(()=>{
   const grid=document.querySelector('[data-rack-u-grid]').getBoundingClientRect();
   return [...document.querySelectorAll('.rack-side-rail')].map(rail=>{
    const box=rail.getBoundingClientRect(),style=getComputedStyle(rail);
    return {side:rail.dataset.side,label:rail.getAttribute('aria-label'),width:box.width,height:box.height,top:box.top-grid.top,
     background:style.backgroundImage,border:rail.dataset.side==='left'?style.borderRightColor:style.borderLeftColor,
     rows:[...document.querySelector('[data-rack-u-grid]').children].map(row=>{
      const r=row.getBoundingClientRect();return {top:r.top-box.top,height:r.height,u:Number(row.dataset.rackDropU)};
     }),occupied:[...rail.querySelectorAll('[data-vertical-accessory]')].map(item=>{
      const r=item.getBoundingClientRect(),s=getComputedStyle(item);return {id:item.dataset.verticalAccessory,top:r.top-box.top,height:r.height,colour:s.backgroundColor};
     })};
   });
  });
  assert.deepEqual(rails.map(r=>r.side),['left','right']);
  for(const rail of rails){
   assert.match(rail.label,new RegExp(face+' face'));assert.equal(rail.width,width<=700?23:29);
   assert.equal(rail.top,0);assert.equal(rail.height,42*40);assert.equal(rail.border,'rgb(100, 116, 139)');
   assert.equal(rail.background,'repeating-linear-gradient(rgb(51, 65, 85) 0px, rgb(51, 65, 85) 38px, rgb(71, 85, 105) 38px, rgb(71, 85, 105) 40px)');
   for(const row of rail.rows){assert.equal(row.top,(42-row.u)*40);assert.equal(row.height%40,0);}
   assert.ok(rail.rows.some(row=>row.height===80),'Multi-U equipment retains aligned boundaries');
   for(const item of rail.occupied){
    const record=await page.evaluate(id=>appState.rackAccessories.find(a=>a.id===id),item.id);
    assert.equal(item.top,(42-record.startU-record.heightU+1)*40);assert.equal(item.height,record.heightU*40);
    assert.equal(item.colour,record.type==='cable_vertical'?'rgb(88, 98, 110)':'rgb(57, 101, 138)');
   }
   const add=page.locator('.rack-side-rail[data-side="'+rail.side+'"] .rail-add');
   await add.hover({position:{x:10,y:5}});
   assert.deepEqual(await add.evaluate(el=>({hover:el.matches(':hover'),fill:getComputedStyle(el).backgroundColor,pattern:getComputedStyle(el.parentElement).backgroundImage})),
    {hover:true,fill:'rgba(50, 70, 93, 0.2)',pattern:rail.background});
  }
  const rackWidth=await page.evaluate(()=>document.documentElement.scrollWidth);
  if(width>=390)assert.ok(rackWidth<=width);
  if(captureRacks&&width===1440&&!dark&&face==='front'){
   await page.evaluate(()=>document.querySelector('[data-rack-scroll]').scrollTop=160);
   await page.mouse.move(0,0);
   await page.screenshot({path:path.join(out,'rack-rails-candidate.png'),fullPage:true});
  }
  const preview=await page.evaluate(face=>{
   const pane=document.querySelector('[data-rack-scroll]');pane.scrollTop=700;
   const dispatch=(el,type,y,dt)=>el.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:dt,clientX:el.getBoundingClientRect().x+5,clientY:y}));
   const footprint=el=>{const s=getComputedStyle(el);return {position:s.position,border:s.borderTopWidth,colour:s.borderTopColor,height:el.getBoundingClientRect().height};};
   const before=pane.scrollHeight,source=document.querySelector('[data-rack-accessory="horizontal-'+face+'"]'),dt=new DataTransfer();
   dispatch(source,'dragstart',source.getBoundingClientRect().y+5,dt);
   const row=document.querySelector('[data-rack-drop-u="26"]');dispatch(row,'dragover',row.getBoundingClientRect().y+5,dt);
   const horizontal=footprint(document.querySelector('.rack-drag-preview'));
   const horizontalScrollUnchanged=pane.scrollHeight===before;
   const label=document.querySelector('.rack-drag-hud').textContent;
   // Out-of-bounds placement must retain the approved invalid styling.
   const top=document.querySelector('[data-rack-drop-u="1"]');dispatch(top,'dragover',top.getBoundingClientRect().y+5,dt);
   const invalid=document.querySelector('.rack-drag-preview').classList.contains('invalid');
   dispatch(source,'dragend',0,dt);
   const v=document.querySelector('[data-vertical-accessory="vertical-'+face+'"]'),rail=document.querySelector('.vertical-rack-accessory-rail[data-side="right"]'),vd=new DataTransfer();
   dispatch(v,'dragstart',v.getBoundingClientRect().y+5,vd);dispatch(rail,'dragover',rail.getBoundingClientRect().bottom-600,vd);
   const vertical=footprint(document.querySelector('.rack-vertical-drop-preview'));
   const verticalScrollUnchanged=pane.scrollHeight===before;
   const left=document.querySelector('.vertical-rack-accessory-rail[data-side="left"]');dispatch(left,'dragover',left.getBoundingClientRect().bottom-1400,vd);
   const verticalInvalid=document.querySelector('.rack-vertical-drop-preview').classList.contains('invalid');
   const beforeInvalid=JSON.stringify(appState.rackAccessories);
   dispatch(left,'drop',left.getBoundingClientRect().bottom-1400,vd);
   const invalidDropUnchanged=JSON.stringify(appState.rackAccessories)===beforeInvalid;
   dispatch(v,'dragend',0,vd);
   return {horizontal,vertical,horizontalScrollUnchanged,verticalScrollUnchanged,label,invalid,verticalInvalid,invalidDropUnchanged,clean:!document.querySelector('.rack-drop-preview,.rack-drag-hud')};
  },face);
  assert.equal(preview.horizontal.position,'absolute');assert.equal(preview.vertical.position,'absolute');
  assert.equal(preview.horizontal.border,'3px');assert.equal(preview.vertical.border,'3px');
  assert.equal(preview.horizontal.colour,'rgb(59, 130, 246)');assert.equal(preview.vertical.colour,'rgb(59, 130, 246)');
  assert.ok(preview.horizontalScrollUnchanged&&preview.verticalScrollUnchanged&&preview.invalid&&preview.verticalInvalid&&preview.invalidDropUnchanged&&preview.clean,JSON.stringify(preview));
  assert.match(preview.label,/Move to U/);
  if(captureRacks&&(width===1440||width===390)&&face==='front'){
   await page.locator('[data-rack-scroll]').scrollIntoViewIfNeeded();
   await page.evaluate(face=>{
    const pane=document.querySelector('[data-rack-scroll]');pane.scrollTop=500;
    const source=document.querySelector('[data-rack-accessory="horizontal-'+face+'"]'),row=document.querySelector('[data-rack-drop-u="26"]'),dt=new DataTransfer();
    source.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt,clientY:source.getBoundingClientRect().y+5}));
    row.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt,clientX:row.getBoundingClientRect().x+50,clientY:row.getBoundingClientRect().y+5}));
   },face);
   await page.locator('[data-rack-scroll]').screenshot({path:path.join(out,`rack-preview-${width}-${dark?'dark':'light'}.png`)});
   await page.evaluate(()=>{document.dispatchEvent(new DragEvent('dragend',{bubbles:true}));document.querySelector('[data-rack-scroll]').scrollTop=700;});
  }

  const horizontal=await page.evaluate(async face=>{const ok=await moveRackAccessoryToPosition('horizontal-'+face,'rack-0',30);return {ok,scroll:document.querySelector('[data-rack-scroll]').scrollTop};},face);
  assert.ok(horizontal.ok);assert.equal(horizontal.scroll,700);
  const response=page.waitForResponse(r=>r.url().endsWith('/api/inventory/state'));
  await page.evaluate(face=>{const v=document.querySelector('[data-vertical-accessory="vertical-'+face+'"]'),rail=document.querySelector('.vertical-rack-accessory-rail[data-side="right"]'),dt=new DataTransfer();document.querySelector('[data-rack-scroll]').scrollTop=700;v.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));rail.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt,clientY:rail.getBoundingClientRect().bottom-600}));},face);
  await response;await page.waitForFunction(()=>document.querySelector('[data-rack-scroll]').scrollTop===700);
  const saved=await page.evaluate(async face=>(await(await fetch('/api/inventory/state')).json()).rackAccessories.find(a=>a.id==='vertical-'+face),face);
  assert.equal(saved.side,'right');assert.equal(saved.face,face);
  // Return to the left rail for the next scenario, through the normal saved record API.
  await page.evaluate(async face=>{const a=appState.rackAccessories.find(a=>a.id==='vertical-'+face);a.side='left';await nextRackBridge.saveAccessory(a.id,a);},face);
  await page.evaluate(face=>openRackAccessoryEditor('rack-0',30,'horizontal-'+face),face);
  assert.ok((await page.locator('#rack-accessory-remove-button').getAttribute('class')).split(' ').includes('btn'));
  await page.locator('#rack-accessory-remove-button').click();await page.locator('#remove-cancel').click();
  assert.equal(await page.locator('#rack-accessory-remove-button').evaluate(el=>el===document.activeElement),true);
  await page.evaluate(()=>closeModal(true));
  const inventory=()=>page.evaluate(async()=>({saved:await(await fetch('/api/inventory/state')).json(),local:JSON.parse(JSON.stringify(appState))}));
  const before=await inventory();
  await page.evaluate(face=>openRackAccessoryEditor('rack-0',10,'vertical-'+face),face);
  await page.locator('#rack-accessory-remove-button').focus();await page.keyboard.press('Enter');
  const cancel=page.locator('#remove-cancel'),accept=page.locator('#remove-accept');
  assert.equal(await cancel.textContent(),'Keep accessory');assert.equal(await accept.textContent(),'Remove accessory');
  assert.ok(await cancel.evaluate(el=>el===document.activeElement));
  assert.match(await page.locator('#remove-confirm').innerText(),/Other equipment will not be changed\./);
  for(const button of [cancel,accept]){
   const style=await button.evaluate(el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return {padding:s.padding,border:s.borderTopWidth,radius:s.borderRadius,visible:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight};});
   assert.deepEqual(style,{padding:'10px 15px',border:'1px',radius:'9px',visible:true});
  }
  assert.equal(await cancel.evaluate(el=>getComputedStyle(el).outlineColor),dark?'rgb(157, 201, 255)':'rgb(20, 43, 67)');
  assert.equal(await cancel.evaluate(el=>getComputedStyle(el).outlineWidth),'2px');
  // The existing shared modal handler redirects Tab to the underlying editor.
  // Preserve that behaviour here; check both buttons' visible focus separately.
  await page.keyboard.press('Tab');assert.ok(await page.locator('#modal-content').evaluate(el=>el.contains(document.activeElement)));
  await accept.focus();assert.ok(await accept.evaluate(el=>el===document.activeElement));
  assert.equal(await accept.evaluate(el=>getComputedStyle(el).outlineWidth),'2px');
  assert.equal(await accept.evaluate(el=>getComputedStyle(el).color),dark?'rgb(254, 205, 211)':'rgb(179, 78, 69)');
  await cancel.hover();assert.equal(await cancel.evaluate(el=>getComputedStyle(el).backgroundColor),dark?'rgb(48, 70, 92)':'rgb(245, 248, 251)');
  await accept.hover();assert.equal(await accept.evaluate(el=>getComputedStyle(el).backgroundColor),dark?'rgb(76, 45, 58)':'rgb(255, 246, 244)');
  const boxes=await page.locator('#remove-confirm button').evaluateAll(els=>els.map(el=>({x:el.getBoundingClientRect().x,y:el.getBoundingClientRect().y})));
  if(width>=1280){assert.equal(boxes[0].y,boxes[1].y);assert.ok(boxes[0].x<boxes[1].x);}
  if(width===320)assert.ok(boxes[1].y>boxes[0].y,'Narrow confirmation actions wrap');
  if(captureRacks&&width===1440&&!dark&&face==='front'){
   await cancel.focus();await page.mouse.move(0,0);
   await page.screenshot({path:path.join(out,'rack-confirmation-candidate.png'),fullPage:false});
  }
  await cancel.click();assert.deepEqual(await inventory(),before);
  assert.ok(await page.locator('#rack-accessory-remove-button').evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Enter');await page.keyboard.press('Escape');assert.equal(await page.locator('#remove-confirm').count(),0);
  assert.deepEqual(await inventory(),before);assert.ok(await page.locator('#rack-accessory-remove-button').evaluate(el=>el===document.activeElement));
  if(width===1440&&!dark&&face==='front'){
   await page.route('**/api/inventory/record/delete',route=>route.fulfill({status:503,json:{error:'Fictional save failure'}}));
   await page.keyboard.press('Enter');await accept.click();
   await page.locator('#toast').filter({hasText:'Accessory could not be removed. Your previous inventory is unchanged.'}).waitFor();
   assert.deepEqual(await inventory(),before);
   await page.unroute('**/api/inventory/record/delete');
   await page.locator('#rack-accessory-remove-button').focus();
  }
  await page.keyboard.press('Enter');
  const deleted=page.waitForResponse(r=>r.url().endsWith('/api/inventory/record/delete'));
  await accept.click();assert.equal((await deleted).status(),200);
  await page.locator('#modal-container').waitFor({state:'hidden'});
  const after=await inventory(),selected='vertical-'+face;
  const {changeHistory:previousHistory,...savedBefore}=before.saved,{changeHistory:removalHistory,...savedAfter}=after.saved;
  assert.deepEqual(savedAfter,{...savedBefore,rackAccessories:before.saved.rackAccessories.filter(a=>a.id!==selected)});
  assert.equal(removalHistory.at(-1).changes[0].action,'Deleted');
  assert.equal(removalHistory.at(-1).changes[0].recordSubject.id,selected);
  assert.deepEqual(after.local.rackAccessories,before.local.rackAccessories.filter(a=>a.id!==selected));
  // Restore only this fictional record for the next viewport through the normal save API.
  await page.evaluate(async record=>{if(!await nextRackBridge.saveAccessory(record.id,record))throw Error('Fixture restore failed');renderContent();},before.local.rackAccessories.find(a=>a.id===selected));
  const directBefore=await inventory();
  const viewRemove=page.locator('[data-rack-accessory="horizontal-'+face+'"] [data-action="delete-rack-accessory"]');
  await viewRemove.focus();await page.keyboard.press('Enter');
  assert.ok(await cancel.evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Tab');assert.ok(await accept.evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Shift+Tab');assert.ok(await cancel.evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Enter');assert.ok(await viewRemove.evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Enter');await page.keyboard.press('Escape');assert.ok(await viewRemove.evaluate(el=>el===document.activeElement));
  assert.deepEqual(await inventory(),directBefore);
  results.push({kind:'rack',width,dark,face,scroll:700,preview,rails,rackWidth,confirmation:{editorTabRedirects:true,keep:true,escape:true,focus:true,selectedRemoval:true}});
 }
 if(process.env.CAFFOOT_APPROVED_RACKS_ONLY==='1'){
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'approved-owner-racks.json'),JSON.stringify(results,null,2));
  console.log('PASS: '+results.length+' rack layouts; rail geometry/colours/hover, confirmation styling/keyboard/cancellation/removal, valid/invalid previews and saved placement.');return;
 }
 await page.evaluate(()=>switchTab('account'));
 assert.equal(await page.locator('#account-email-status').textContent(),'Not Verified');
 assert.ok(await page.locator('#open-email-verification').isDisabled());
 // The backend's proof/security tests exercise real tokens; these browser routes only test UI states.
 let verified=false;
 await page.route('**/api/account/profile',async route=>{
  if(route.request().method()!=='GET')return route.continue();
  await route.fulfill({json:{firstName:'Fictional',lastName:'Person',displayName:'Fictional Person',email:'fictional@example.test',emailVerified:verified,hasPhoto:false}});
 });
 await page.route('**/api/account/email/request',route=>route.fulfill({json:{message:'If recovery is available, instructions will be emailed. Otherwise, contact your Caffoot Lite administrator.',challengeId:'f'.repeat(64)}}));
 let confirmFails=true;
 await page.route('**/api/account/email/confirm',route=>{
  assert.deepEqual(Object.keys(route.request().postDataJSON()).sort(),['challengeId','password','token']);
  if(confirmFails)return route.fulfill({status:400,json:{error:'Invalid or expired confirmation'}});
  verified=true;return route.fulfill({json:{status:'Email verified'}});
 });
 await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();await page.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important}'});await page.evaluate(()=>switchTab('account'));
 assert.equal(await page.locator('#account-email-status').textContent(),'Not Verified');
 await page.locator('#account-email').fill('changed@example.test');assert.ok(await page.locator('#open-email-verification').isDisabled());
 await page.locator('#account-email').fill('fictional@example.test');await page.locator('#open-email-verification').click();
 assert.ok(await page.locator('#email-verification-code-fields').isHidden());
 await page.locator('#account-email-verification-form input[name="password"]').fill('Fictional password');await page.locator('#request-email-verification').click();
 await page.locator('#email-verification-code-fields').waitFor();
 const verificationCode=page.locator('#account-email-verification-form input[name="token"]');
 assert.equal(await verificationCode.getAttribute('maxlength'),'8');assert.equal(await verificationCode.getAttribute('inputmode'),'numeric');
 await verificationCode.evaluate(el=>{const clipboard=new DataTransfer();clipboard.setData('text',' 00001234\n');el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:clipboard,bubbles:true,cancelable:true}));});
 assert.equal(await verificationCode.inputValue(),'00001234');
 await page.locator('#account-email-verification-form button[type="submit"]').click();await page.locator('#email-verification-message').filter({hasText:'Invalid or expired'}).waitFor();
 assert.equal(await page.locator('#account-email-status').textContent(),'Not Verified');
 confirmFails=false;await page.locator('#account-email-verification-form button[type="submit"]').click();
 await page.waitForFunction(()=>document.querySelector('#account-email-status').textContent==='Verified');assert.ok(await page.locator('#open-email-verification').isHidden());
 assert.equal(await page.locator('#account-email-verification-form input[name="password"]').inputValue(),'');results.push({kind:'verification',dirty:true,failure:true,success:true});
 verified=false;
 await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();await page.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important}'});
 for(const width of [1440,1280,390,320])for(const dark of [false,true]){
  await page.setViewportSize({width,height:844});await page.evaluate(dark=>{caffootSetTheme(dark?'dark':'light');switchTab('account');},dark);
  await page.locator('#open-email-verification').focus();await page.keyboard.press('Enter');
  await page.locator('#account-email-verification-form input[name="password"]').fill('Fictional password');await page.locator('#request-email-verification').click();await page.locator('#email-verification-code-fields').waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Verification form must fit '+width);
  if(width===1440||width===390)await page.screenshot({path:path.join(out,`verification-${width}-${dark?'dark':'light'}.png`),fullPage:true,mask:[page.locator('#account-email-verification-form input')]});

  const enlarged=await page.evaluate(()=>{
   const panel=document.querySelector('#account-email-verification');
   const sizes=[...panel.querySelectorAll('*')].map(el=>[el,getComputedStyle(el).fontSize]);
   sizes.forEach(([el,size])=>{el.style.fontSize=(parseFloat(size)*2)+'px';});
   return {overflow:document.documentElement.scrollWidth>innerWidth,wide:[...panel.querySelectorAll('*')].filter(el=>el.getBoundingClientRect().right>innerWidth).map(el=>({tag:el.tagName,class:el.className,text:el.textContent.slice(0,40)}))};
  });
  assert.ok(!enlarged.overflow,'Enlarged verification text: '+width+' '+JSON.stringify(enlarged));
  await page.locator('#cancel-email-verification').click();
  assert.equal(await page.locator('#account-email-verification-form input[name="password"]').inputValue(),'');
  assert.equal(await page.locator('#account-email-verification-form input[name="token"]').inputValue(),'');
  assert.ok(await page.locator('#open-email-verification').evaluate(el=>el===document.activeElement));
  results.push({kind:'verification-layout',width,dark,cancelClearsSecrets:true});
 }
 await page.locator('#open-email-verification').click();await page.locator('#account-email-verification-form input[name="password"]').fill('Fictional password');
 assert.ok(await page.evaluate(()=>{const previous=document.querySelector('#account-email-verification-form');switchTab('dashboard');return previous.elements.password.value==='';}),'Account navigation clears the previous form');

 // An unauthenticated page must show the same next step for every neutral result.
 const publicContext=await context.browser().newContext({ignoreHTTPSErrors:true});
 const signIn=await publicContext.newPage();signIn.on('pageerror',error=>errors.push(error.message));
 await signIn.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//,route=>route.abort());
 let requestFails=false,resetFails=true,requests=[],requestGate=null,releaseRequest;
 await signIn.route('**/api/recovery/request',async route=>{
  requests.push(route.request().postDataJSON());
  if(requestGate)await requestGate;
  return route.fulfill(requestFails?{status:503,json:{error:'Service unavailable'}}:{json:{message:'If recovery is available, instructions will be emailed. Otherwise, contact your Caffoot Lite administrator.',challengeId:'f'.repeat(64)}});
 });
 await signIn.route('**/api/recovery/confirm',route=>{
  assert.deepEqual(Object.keys(route.request().postDataJSON()).sort(),['challengeId','mfa_code','password','token']);
  return route.fulfill(resetFails?{status:400,json:{error:'Invalid or expired confirmation'}}:{json:{status:'Password updated; sign in with your authenticator if required'}});
 });
 await signIn.goto(address+'/');await signIn.locator('#auth-heading').filter({hasText:'Welcome Back'}).waitFor();
 await signIn.getByText('Forgot Password?',{exact:true}).click();await signIn.locator('#recovery-request-form input').fill('fictional-user');
 requestGate=new Promise(resolve=>{releaseRequest=resolve;});
 const pendingResponse=signIn.waitForResponse(response=>response.url().endsWith('/api/recovery/request'));
 await signIn.locator('#recovery-request-form button').click();
 assert.match(await signIn.locator('#recovery-message').textContent(),/Requesting recovery/);
 assert.ok(await signIn.locator('#recovery-request-form button').isDisabled());
 assert.equal(await signIn.locator('#recovery-request-form').getAttribute('aria-busy'),'true');
 assert.ok(await signIn.locator('#recovery-message').evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}));
 await signIn.locator('#recovery-back').click();releaseRequest();await pendingResponse;requestGate=null;
 assert.ok(await signIn.locator('#recovery-confirm-form').isHidden());
 assert.ok(await signIn.locator('#form').isVisible());
 for(const [width,height] of [[1440,950],[1280,800],[900,800],[768,800],[730,800],[390,844],[320,700]])for(const dark of [false,true]){
  await signIn.setViewportSize({width,height});await signIn.goto(address+'/');await signIn.bringToFront();await signIn.locator('#auth-heading').filter({hasText:'Welcome Back'}).waitFor();
  await signIn.evaluate(dark=>{localStorage.setItem('caffoot_theme_preference',dark?'dark':'light');applySignInTheme();},dark);
  await signIn.addStyleTag({content:'.screen{animation:none!important}'});
  assert.equal(await signIn.locator('.brand-tagline-heading').textContent(),'Simplicity in everything.');
  assert.equal(await signIn.locator('.brand-tagline-detail').textContent(),'Your infrastructure. Your users. Your data.');
  assert.ok(await signIn.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const lines=await signIn.locator('.brand-tagline-detail').evaluate(el=>el.getBoundingClientRect().height/parseFloat(getComputedStyle(el).lineHeight));assert.equal(lines,1);
  await signIn.getByText('Forgot Password?',{exact:true}).click();assert.ok(await signIn.locator('#recovery-confirm-form').isHidden());assert.ok(await signIn.locator('#form').isHidden());
  await signIn.locator('#recovery-request-form input').fill('fictional-user');await signIn.locator('#recovery-request-form button').click();
  await signIn.locator('#recovery-confirm-form').waitFor();assert.ok(await signIn.locator('#form').isHidden());assert.equal(await signIn.locator('#recovery-message').getAttribute('role'),'status');
  assert.ok(await signIn.locator('#recovery-message').evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}));
  assert.equal(await signIn.locator('#recovery-confirm-form input[name="token"]').evaluate(el=>el===document.activeElement),true);
  const recoveryCode=signIn.locator('#recovery-confirm-form input[name="token"]');
  assert.equal(await recoveryCode.getAttribute('maxlength'),'8');assert.equal(await recoveryCode.getAttribute('inputmode'),'numeric');
  await recoveryCode.evaluate(el=>{const clipboard=new DataTransfer();clipboard.setData('text',' 00001234\n');el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:clipboard,bubbles:true,cancelable:true}));});
  assert.equal(await recoveryCode.inputValue(),'00001234');await signIn.locator('#recovery-confirm-form input[name="password"]').fill('Fictional reset password');await signIn.locator('#recovery-confirm-form input[name="confirmPassword"]').fill('Fictional reset password');
  await signIn.locator('#recovery-confirm-form button').click();await signIn.locator('#recovery-message').filter({hasText:'Invalid or expired'}).waitFor();
  await signIn.locator('#recovery-back').click();assert.ok(await signIn.locator('#recovery-confirm-form').isHidden());
  assert.equal(await signIn.locator('#recovery-confirm-form input[name="password"]').inputValue(),'');
  if(width===1440||width===390)await signIn.screenshot({path:path.join(out,`sign-in-approved-${width}-${dark?'dark':'light'}.png`),fullPage:true});
  await signIn.evaluate(()=>document.documentElement.style.fontSize='200%');assert.ok(await signIn.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await signIn.evaluate(()=>{
   document.documentElement.style.fontSize='';
   const sizes=[...document.querySelectorAll('.auth-shell *')].map(el=>[el,getComputedStyle(el).fontSize]);
   sizes.forEach(([el,size])=>{el.style.fontSize=(parseFloat(size)*2)+'px';});
  });
  assert.ok(await signIn.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Doubled Sign In text must fit '+width);
  results.push({kind:'sign-in',width,dark,normalAndEnlarged:true});
 }
 requestFails=true;await signIn.getByText('Forgot Password?',{exact:true}).click();await signIn.locator('#recovery-request-form input').fill('fictional-user');await signIn.locator('#recovery-request-form button').click();await signIn.locator('#recovery-message').filter({hasText:'Service unavailable'}).waitFor();assert.ok(await signIn.locator('#recovery-confirm-form').isHidden());
 requestFails=false;await signIn.locator('#recovery-request-form button').click();await signIn.locator('#recovery-confirm-form').waitFor();
 await signIn.locator('#recovery-resend').click();assert.ok(await signIn.locator('#recovery-confirm-form').isHidden());await signIn.locator('#recovery-request-form button').click();await signIn.locator('#recovery-confirm-form').waitFor();
 resetFails=false;await signIn.locator('#recovery-confirm-form input[name="token"]').fill('00001234');await signIn.locator('#recovery-confirm-form input[name="password"]').fill('Fictional reset password');await signIn.locator('#recovery-confirm-form input[name="confirmPassword"]').fill('Fictional reset password');await signIn.locator('#recovery-confirm-form button').click();await signIn.locator('#recovery-message').filter({hasText:'Password updated'}).waitFor();assert.ok(await signIn.locator('#recovery-confirm-form').isHidden());assert.equal(await signIn.locator('#recovery-confirm-form input[name="password"]').inputValue(),'');
 assert.ok(requests.every(payload=>Object.keys(payload).length===1&&'username' in payload));await publicContext.close();
 await page.bringToFront();
 for(const width of [1440,1280,390,320])for(const dark of [false,true]){
  await page.setViewportSize({width,height:844});await page.evaluate(dark=>{caffootSetTheme(dark?'dark':'light');switchTab('account');activeAccountSection='about';renderContent();},dark);
  const tagline=page.locator('.account-panel[data-section="about"] .card-head .sub');assert.equal(await tagline.textContent(),'Simplicity in everything.Your infrastructure. Your users. Your data.');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await page.locator('.account-panel[data-section="about"] .info-row').count(),3);
  if(width===1440||width===390)await page.screenshot({path:path.join(out,`about-approved-${width}-${dark?'dark':'light'}.png`),fullPage:true});
  await page.locator('.account-panel[data-section="about"] .card-head .sub').evaluate(el=>{
   const sizes=[el,...el.querySelectorAll('*')].map(node=>[node,getComputedStyle(node).fontSize]);
   sizes.forEach(([node,size])=>{node.style.fontSize=(parseFloat(size)*2)+'px';});
  });
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Doubled About tagline must fit '+width);
  results.push({kind:'about',width,dark,enlargedTagline:true});
 }
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'approved-owner-batch.json'),JSON.stringify(results,null,2));
 console.log('Approved owner batch passed: rack previews/persistence/scroll, guided verification/recovery, branding and responsive layouts.');
};
