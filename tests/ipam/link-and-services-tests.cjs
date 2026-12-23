// Cover the remaining Device-to-IPAM alias and documented service variants.
const assert=require('node:assert/strict');
const {run,state,persisted}=require('../fixtures/browser-session.cjs');
const {layoutSuite,inspect}=require('../fixtures/ui-layout.cjs');
const serviceFieldSpacing={selector:':scope > label',column:13,row:13,fieldContent:{
 caption:':scope > span',control:':scope > input,:scope > select,:scope > .caffoot-select-host > .caffoot-search-trigger',
 error:':scope > .ipam-field-error',errorGap:6
}};
const serviceGrid='[data-service-row] > .ipam-form-grid';

async function checkSpacingRejectsInvalidGeometry(page,field){
 await page.setViewportSize({width:320,height:844});
 const theme=await page.evaluate(()=>document.documentElement.classList.contains('dark')?'dark':'light');
 const read=()=>page.evaluate(inspect,{root:'#modal-content.ipam-modal',required:'#sub-network-services[open]',
  id:'service-spacing-negative',role:'IPAM editor',source:'interface/styles/components.css',width:320,theme,
  rules:{[serviceGrid]:{siblings:serviceFieldSpacing}}});
 assert.deepEqual((await read()).failures,[]);
 const row=field.locator('..');
 const message=row.locator('.ipam-field-error');
 const following=row.locator('+ label');
 const original=await field.getAttribute('aria-describedby');
 try{
  await message.evaluate(error=>error.style.marginBlockEnd='0');
  assert.ok((await read()).failures.some(f=>f.expected==='sibling gap >= 13'&&f.actual.gap===8),
   'The original visible 8px error gap must fail');
  await message.evaluate(error=>error.style.removeProperty('margin-block-end'));
  await following.evaluate(label=>label.style.transform='translateY(-25px)');
  assert.ok((await read()).failures.some(f=>f.expected==='sibling gap >= 13'&&f.actual.gap<0),
   'Overlapping visible fields must fail');
  await following.evaluate(label=>label.style.removeProperty('transform'));
  await message.evaluate(error=>error.style.visibility='hidden');
  assert.ok((await read()).failures.some(f=>f.expected==='one visible associated error for this invalid control'),
   'An invisible error must fail even if it still reserves space');
  await message.evaluate(error=>error.style.removeProperty('visibility'));
  await field.evaluate(control=>control.setAttribute('aria-describedby','sub-cidr'));
  assert.ok((await read()).failures.some(f=>f.expected==='one visible associated error for this invalid control'),
   'An unrelated description must fail');
 }finally{
  await field.evaluate((control,id)=>control.setAttribute('aria-describedby',id),original);
  await following.evaluate(label=>label.style.removeProperty('transform'));
  await message.evaluate(error=>{error.style.removeProperty('visibility');error.style.removeProperty('margin-block-end');});
  await page.setViewportSize({width:1440,height:950});
 }
}

async function checkLinkAndServices({page,browser,address,tmp,python,errors}){
 const one={count:1},action={count:1,reachable:true,title:true};
 const link=(blocked=false)=>({root:'.device-review-dialog:has(#device-ipam-link-form)',required:'#device-ipam-link-subnet'+(blocked?':disabled':''),role:'Devices and IPAM editor',source:'interface/screens/device-details.html:link-ipam-dialog',rules:width=>({
  '#device-ipam-link-subnet':one,'footer [type="submit"]':{...action,...(width<=700?{min:{height:44}}:{})},'footer [data-action="cancel-device-ipam-link"]':action,
  ...(blocked?{'footer [type="submit"]:disabled':one}:{})
 })});
 const services=rules=>({root:'#modal-content.ipam-modal',required:'#sub-network-services[open]',role:'IPAM editor with Devices read',source:'interface/application.js:installSubnetServiceEditor',rules:width=>({
  ':scope':{count:1,size:{width:width===1440?1030:width-36}},
  '#sub-network-services > [data-service-lists]':{
   count:1,bounded:true,
   ...(width===1440?{columns:2,css:{display:'grid',columnGap:'14px'}}:{css:{display:'block'}})
  },
  ...rules
 })});
 const serviceGeometry=(count,redacted=false)=>({...services({
  '[data-service-kind="dhcpServers"] [data-service-row],[data-service-kind="dnsServers"] [data-service-row]':{count,css:{padding:'14px',marginTop:'14px',marginBottom:'14px',borderTopWidth:'1px',borderRadius:'12px'}},
  '[data-service-row]:last-of-type':{optional:count===0,next:':scope > [data-service-action="add"]',gap:14},
  '[data-service-row] legend':{optional:count===0,css:{fontSize:'14px',fontWeight:'700',paddingLeft:'6px'}},
  [serviceGrid]:{optional:count===0,next:'.ipam-service-actions',gap:12,siblings:serviceFieldSpacing},
  '[data-service-row] .ipam-field':{optional:count===0,fieldGap:6,css:{fontSize:'12px',fontWeight:'730'}},
  '[data-service-row] input,[data-service-row] select':{optional:count===0,size:{height:42}},
  '.ipam-service-actions':{optional:count===0,css:{columnGap:'10px',rowGap:'12px'},siblings:{selector:':scope > button',column:10,row:12}},
  '[data-service-action]':{size:{height:40},reachable:true,title:true}
 }),role:redacted?'IPAM editor without Devices access':'IPAM editor with Devices read'});
 const validation=kind=>services({
  [serviceGrid]:{count:1,next:'.ipam-service-actions',gap:12,siblings:serviceFieldSpacing},
  ['[data-service-kind="'+kind+'"] [data-field="address"][aria-invalid="true"]']:{...one,size:{height:42}},
  ['[data-service-kind="'+kind+'"] [data-field="notes"]']:{...one,size:{height:42}},
  '.ipam-field-error':{...one,contrast:true}
 });
 const layout=layoutSuite({
  'dhcp-invalid':validation('dhcpServers'),'dns-invalid':validation('dnsServers'),
  zero:serviceGeometry(0),one:serviceGeometry(2),three:serviceGeometry(6),selected:serviceGeometry(6),redacted:serviceGeometry(6,true),link:link(),blocked:link(true),
  'link-invalid':{...link(),required:'#device-ipam-link-subnet[aria-invalid="true"]:focus'},
  dhcp:services({'[data-service-kind="dhcpServers"] [data-service-row]':{count:2},'[data-service-action="up"]':action,'[data-service-action="down"]':action}),
  internal:services({'[data-service-kind="dnsServers"] [data-field="reference"]':one}),
  'services-removed':services({'[data-service-row]':{count:0},'[data-service-action="add"]':{count:2,title:true,reachable:true}})
 });
 const before=await state(page);
 for(const [id,fixture] of [['inside','link'],['outside','blocked']]){
  await page.evaluate(id=>{switchTab('devices');openDeviceDetailView(id);selectDeviceDetailsTab('network');},id);
  await page.locator('[data-action="open-device-ipam-link"]').click();await page.locator('#device-ipam-link-form').waitFor();await layout.measure(page,fixture);
  if(id==='inside'){
   await page.locator('footer [type="submit"]').click();
   await page.locator('#device-ipam-link-subnet[aria-invalid="true"]:focus').waitFor();await layout.measure(page,'link-invalid');
   assert.equal(await page.locator('#toast[data-notification-type="error"]:not(.opacity-0)').count(),0);
   assert.match(await page.locator('#device-ipam-link-subnet').getAttribute('aria-describedby'),/validation-error/);
  }
  await page.locator('footer [data-action="cancel-device-ipam-link"]').click();await page.locator('#device-ipam-link-form').waitFor({state:'detached'});
  const restored=page.locator('[data-action="open-device-ipam-link"][data-id="'+id+'"]');
  assert.equal(await restored.evaluate(node=>node===document.activeElement),true);
  await restored.press('Enter');
  await page.locator('#device-ipam-link-form').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#device-ipam-link-form').waitFor({state:'detached'});
  assert.equal(await restored.evaluate(node=>node===document.activeElement),true);
  await page.evaluate(()=>closeModal(true));assert.deepEqual(await state(page),before);
 }
 await page.evaluate(()=>{switchTab('ipam');openSubnetModal('lan');});await page.locator('#sub-optional-details > summary').click();await page.locator('#sub-network-services > summary').click();
 const dhcp=page.locator('[data-service-kind="dhcpServers"]');
 await dhcp.getByRole('button',{name:'Add DHCP Server',exact:true}).click();
 await dhcp.locator('[data-field="label"]').fill('First External');await dhcp.locator('[data-field="address"]').fill('192.0.2.53');
 await dhcp.getByRole('button',{name:'Add DHCP Server',exact:true}).click();
 await dhcp.locator('[data-field="label"]').nth(1).fill('Second External');await dhcp.locator('[data-field="address"]').nth(1).fill('192.0.2.54');
 await layout.measure(page,'dhcp');await dhcp.getByRole('button',{name:'Move Up',exact:true}).click();
 assert.deepEqual(await dhcp.locator('[data-field="label"]').evaluateAll(fields=>fields.map(field=>field.value)),['Second External','First External']);
 const dns=page.locator('[data-service-kind="dnsServers"]');await dns.getByRole('button',{name:'Add DNS Server',exact:true}).click();
 await dns.locator('[data-field="type"]').selectOption('device');await layout.measure(page,'internal');
 page.once('dialog',dialog=>{assert.match(dialog.message(),/Unlink this service record/);return dialog.dismiss();});
 await dns.getByRole('button',{name:'Remove Server',exact:true}).click();assert.equal(await dns.locator('[data-service-row]').count(),1);
 page.once('dialog',dialog=>{assert.match(dialog.message(),/Unlink this service record/);return dialog.accept();});
 await dns.getByRole('button',{name:'Remove Server',exact:true}).click();
 await dhcp.getByRole('button',{name:'Remove Server',exact:true}).first().click();await dhcp.getByRole('button',{name:'Remove Server',exact:true}).click();
 await layout.measure(page,'services-removed');await page.evaluate(()=>closeModal(true));assert.deepEqual(await state(page),before);
 for(const [kind,label] of [['dhcp','DHCP'],['dns','DNS']]){
  await page.evaluate(()=>openSubnetModal('lan'));
  await page.locator('#sub-optional-details > summary').click();
  await page.locator('#sub-network-services > summary').click();
  const group=page.locator('[data-service-kind="'+kind+'Servers"]');
  await group.getByRole('button',{name:'Add '+label+' Server',exact:true}).click();
  const input=group.locator('[data-field="address"]');
  const notes=group.locator('[data-field="notes"]');
  await input.fill('Not an IP address');
  await notes.fill('Fictional server details');
  await page.getByRole('button',{name:'Save Subnet',exact:true}).click();
  await group.locator('[data-field="address"][aria-invalid="true"]:focus').waitFor();
  const message=group.locator('.ipam-field-error');
  assert.match(await message.textContent(),/valid.*IP address/i);
  assert.equal(await notes.inputValue(),'Fictional server details');
  assert.equal(await page.locator('#toast[data-notification-type="error"]:not(.opacity-0)').count(),0);
  await layout.measure(page,kind+'-invalid');
  if(kind==='dns')await checkSpacingRejectsInvalidGeometry(page,input);
  await page.evaluate(()=>closeModal(true));
  assert.deepEqual(await state(page),before);
 }
 // Named populated fixtures exercise both service types and the middle row's three actions.
 await page.evaluate(()=>openSubnetModal('lan'));await page.locator('#sub-optional-details > summary').click();await page.locator('#sub-network-services > summary').click();
 await layout.measure(page,'zero');
 for(let index=0;index<3;index++){
  for(const kind of ['dhcpServers','dnsServers']){
   const group=page.locator('[data-service-kind="'+kind+'"]');await group.locator('[data-service-action="add"]').click();
   const row=group.locator('[data-service-row]').nth(index);await row.locator('[data-field="label"]').fill('Fictional '+kind+' '+index);
   await row.locator('[data-field="address"]').fill('192.0.2.'+(50+index));
  }
  if(index===0)await layout.measure(page,'one');
 }
 await layout.measure(page,'three');
 for(const kind of ['dhcpServers','dnsServers']){
  const linked=page.locator('[data-service-kind="'+kind+'"] [data-service-row]').nth(1);
  await linked.locator('[data-field="type"]').selectOption('device');
  await linked.locator('[data-field="reference"]').selectOption({index:1});
  assert.notEqual(await linked.locator('[data-field="reference"]').inputValue(),'');
 }
 await layout.measure(page,'selected');
 await page.getByRole('button',{name:'Save Subnet',exact:true}).click();
 const saved=await persisted(page,s=>s.batch1.subnets.lan?.dnsServers?.length===3,'Populated service records');
 const serviceLink=saved.batch1.subnets.lan.dnsServers[1];assert.equal(serviceLink.type,'device');
 await page.locator('#modal-container').waitFor({state:'hidden'});
 // Reuse the fixture's real IPAM-only session; grant edit before its first browser read.
 python("import sqlite3,sys; db=sqlite3.connect(sys.argv[1]); db.execute(\"UPDATE account_permission_overrides SET level='edit' WHERE account_id=(SELECT id FROM accounts WHERE username='ipam') AND section='IPAM'\"); db.commit()",[tmp+'/inventory.sqlite3']);
 const identity=JSON.parse(require('node:fs').readFileSync(tmp+'/placement-sessions.json'));
 const restricted=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:950}});
 try{
  await restricted.addCookies([{name:identity.cookie,value:identity.ipam,url:address}]);
  await restricted.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//,route=>route.abort());
  const redacted=await restricted.newPage();redacted.on('pageerror',error=>errors.push(error.message));
  await redacted.goto(address+'/inventory');await redacted.locator('#app[aria-busy="false"]').waitFor();
  await redacted.evaluate(()=>{switchTab('ipam');openSubnetModal('lan');});
  for(const selector of ['#sub-optional-details','#sub-network-services'])if(!await redacted.locator(selector).evaluate(node=>node.open))await redacted.locator(selector+' > summary').click();
  for(const kind of ['dhcpServers','dnsServers']){
   const row=redacted.locator('[data-service-kind="'+kind+'"] [data-service-row]').nth(1);
   assert.equal(await row.locator('[data-field="reference"]').count(),0);assert.equal(await row.locator('p').innerText(),'Linked Device');
   const hidden=saved.batch1.subnets.lan[kind][1];assert.equal(hidden.type,'device');
   assert.ok(!(await row.innerText()).includes(hidden.address));
  }
  await layout.measure(redacted,'redacted');
 }finally{await restricted.close();}
 layout.finish();console.log('IPAM links and services: 13 states passed at 1440/390/320 Light/Dark, including validation, zero/one/three rows, selected and redacted links. Negative spacing and association checks passed.');
}
const longServiceDeviceName='Maplebrook Training Office Infrastructure Services Server For DHCP And DNS';
const serviceDeviceAddress='10.0.0.60';

function prepareSearchableServiceAddresses({python,tmp}){
 python(`import sqlite3, sys
from pathlib import Path
from backend.inventory import reconstruct_inventory, stage_inventory
with sqlite3.connect(Path(sys.argv[1]) / 'inventory.sqlite3') as db:
 state = reconstruct_inventory(db)
 for number in range(60, 69):
  name = sys.argv[2] if number == 60 else f'Fictional Device {number}'
  state['devices'].append(dict(id=f'service-fit-{number}',name=name,type='Server - Physical',
   location='Office',primaryIp=f'10.0.0.{number}',primaryIpMode='basic'))
 stage_inventory(db,state)`,[tmp,longServiceDeviceName]);
}

async function checkServiceAddressContainment({page}){
 const before=await state(page);
 await page.evaluate(()=>{switchTab('ipam');openSubnetModal('lan');});
 await page.locator('#sub-optional-details > summary').click();
 await page.locator('#sub-network-services > summary').click();
 const expectedLabel=longServiceDeviceName+' · '+serviceDeviceAddress;
 for(const [kind,label] of [['dhcpServers','DHCP'],['dnsServers','DNS']]){
  const group=page.locator('[data-service-kind="'+kind+'"]');
  await group.getByRole('button',{name:'Add '+label+' Server',exact:true}).click();
  await group.locator('[data-field="address"]').fill('bad');
 }
 await page.locator('form[data-form-action="subnet"]').evaluate(form=>form.requestSubmit());
 for(const kind of ['dhcpServers','dnsServers']){
   const field=page.locator('[data-service-kind="'+kind+'"] [data-field="address"]');
   assert.equal(await field.getAttribute('aria-invalid'),'true');
 }
 const dhcp=page.locator('[data-service-kind="dhcpServers"] [data-field="address"]');
 await dhcp.fill('192.0.2.1');assert.equal(await dhcp.getAttribute('aria-invalid'),null);
 assert.equal(await page.locator('[data-service-kind="dnsServers"] [data-field="address"]').getAttribute('aria-invalid'),'true');
 for(const kind of ['dhcpServers','dnsServers'])await page.locator('[data-service-kind="'+kind+'"]').getByRole('button',{name:'Remove Server'}).click();
 assert.deepEqual(await state(page),before);
 const links=[];
 for(const [kind,label] of [['dhcpServers','DHCP'],['dnsServers','DNS']]){
  const group=page.locator('[data-service-kind="'+kind+'"]');
  await group.getByRole('button',{name:'Add '+label+' Server',exact:true}).click();
  await group.locator('[data-field="type"]').selectOption('device');
  const select=group.locator('[data-field="reference"]');
  const trigger=group.locator('.caffoot-search-trigger');
  await trigger.scrollIntoViewIfNeeded();
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await trigger.press('Enter');
  const popup=page.locator('.caffoot-search-popup:not([hidden])');
  const search=popup.getByRole('searchbox');
  await search.fill(longServiceDeviceName);
  assert.equal(await popup.getByRole('option').textContent(),expectedLabel);
  await search.press('Enter');
  await popup.waitFor({state:'hidden'});
  const key=await select.inputValue();
  assert.notEqual(key,'');
  assert.equal(await trigger.textContent(),expectedLabel);
  links.push({select,key});
 }
 const close=(first,second)=>Math.abs(first-second)<=1;
 for(const theme of ['light','dark']){
  await page.evaluate(value=>caffootSetTheme(value),theme);
  for(const width of [1440,390,320]){
   await page.setViewportSize({width,height:width===1440?950:844});
   const modalWidth=width===1440?1030:width-36;
   await page.waitForFunction(expected=>Math.abs(document.querySelector('#modal-content').getBoundingClientRect().width-expected)<=1,modalWidth);
   const geometry=await page.locator('[data-service-row]').evaluateAll(rows=>rows.map(row=>{
    const position=element=>{
     const {left,right,top,bottom,width,height}=element.getBoundingClientRect();
     return {left,right,top,bottom,width,height};
    };
    const style=getComputedStyle(row);
    const host=row.querySelector('.caffoot-select-host');
    const trigger=host.querySelector('.caffoot-search-trigger');
    return {
     kind:row.closest('[data-service-kind]').dataset.serviceKind,row:position(row),
     source:position(row.querySelector('[data-field="type"]')),host:position(host),trigger:position(trigger),
     leftInset:parseFloat(style.paddingLeft)+parseFloat(style.borderLeftWidth),
     rightInset:parseFloat(style.paddingRight)+parseFloat(style.borderRightWidth)
    };
   }));
   assert.equal(geometry.length,2);
   for(const {row,source,host,trigger,leftInset,rightInset,kind} of geometry){
    const diagnostic=JSON.stringify({theme,width,kind,row,source,host,trigger,leftInset,rightInset});
    assert.ok(close(source.left,row.left+leftInset)&&close(trigger.right,row.right-rightInset),diagnostic);
    assert.ok(close(trigger.left,host.left)&&close(trigger.right,host.right),diagnostic);
    assert.ok(close(source.height,42)&&close(trigger.height,42)&&close(source.width,trigger.width),diagnostic);
    if(width===1440) assert.ok(close(source.top,trigger.top)&&close(trigger.left-source.right,13),diagnostic);
    else assert.ok(trigger.top>=source.bottom&&close(source.left,trigger.left),diagnostic);
   }
   for(const {select,key} of links)assert.equal(await select.inputValue(),key);
  }
 }
 await page.evaluate(()=>closeModal(true));
 assert.deepEqual(await state(page),before);
 console.log('Long searchable DHCP and DNS Device Address: 12 rendered states contained, keyboard selection retained and no data changes.');
}

if(require.main===module)run(checkServiceAddressContainment,{profile:'placement',prepare:prepareSearchableServiceAddresses})
 .then(()=>run(checkLinkAndServices,{profile:'placement'}))
 .catch(error=>{console.error(error);process.exitCode=1});
module.exports={checkLinkAndServices,checkServiceAddressContainment,prepareSearchableServiceAddresses};
