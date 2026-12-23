// Measure specialist IPAM states without changing the approved network journeys.
const assert=require('node:assert/strict');
const {run,state,persisted}=require('../fixtures/browser-session.cjs');
const {layoutSuite,checkAlignedFields}=require('../fixtures/ui-layout.cjs');
const one={count:1},action={count:1,title:true,reachable:true};
async function checkSpecialistForms({page}){
 const frame=(required,rules)=>({root:'#modal-content.ipam-modal',required,role:'IPAM editor',source:'interface/screens/ipam.html',rules:width=>({'.ipam-modal-head h2':{count:1,title:true},...rules,
 '.ipam-modal-actions > [type="submit"]':{...action,...(width<=700?{min:{height:44}}:{})}})});
 const readOnly=(required,rules)=>({...frame(required,rules),rules:()=>({'.ipam-modal-head h2':{count:1,title:true},...rules})});
 const layout=layoutSuite({
  group:frame('#network-group-name',{'#network-group-description':one}),
  'group-invalid':frame('#network-group-name[aria-invalid="true"]:focus',{'.ipam-field-error':{count:1,contrast:true}}),
  'group-edit':frame('#network-group-delete',{'#network-group-name':one}),
  block:frame('#sub-name',{'#sub-kind':{count:0,present:1},'#sub-cidr':one,'#sub-purpose':{count:0,present:1}}),
  'block-invalid':frame('#sub-name[aria-invalid="true"]:focus',{'.ipam-field-error':{count:2,contrast:true}}),
  'block-edit':frame('[data-action="delete-subnet"]',{'#sub-cidr':one}),
  'block-delete':readOnly('[data-action="confirm-delete-subnet"]',{'[data-action="confirm-delete-subnet"]':action}),
  individual:frame('#ip-status',{'#ip-notes':one}),
  owned:frame('#ip-status:disabled',{'#ip-hostname:disabled':one,'#ip-notes':one}),
  bulk:frame('#bulk-start',{'#bulk-status':one}),
  'bulk-review':{...readOnly('[data-action="apply-bulk-ip-assignment"]',{}),rules:width=>({'[data-action="apply-bulk-ip-assignment"]':{...action,...(width<=700?{min:{height:44}}:{})},'.ipam-modal-actions [data-action="return-from-bulk-ip-assignment"]':action})},
  planning:frame('#subnet-batch-generator details[open]',{'#subnet-batch-parent-name':one,'#subnet-batch-parent-cidr':one}),
  'planning-existing':frame('#subnet-batch-existing',{'#subnet-batch-parent-name':{count:0,present:1}}),
  preview:frame('#subnet-batch-preview',{'[data-subnet-row]':{count:2},'#subnet-batch-back':action}),
  'preview-invalid':frame('#subnet-row-0-name[aria-invalid="true"]',{'.ipam-field-error':{count:6,contrast:true}})
 });
 const cancel=()=>page.evaluate(()=>closeModal(true));
 const submit=selector=>page.locator(selector).evaluate(form=>form.requestSubmit());
 await page.evaluate(()=>{switchTab('ipam');activeIpamTab='manage';renderContent();});
 await page.locator('[data-action="create-network-group"]').click();await page.locator('#network-group-form').waitFor();await layout.measure(page,'group');
 await submit('#network-group-form');await layout.measure(page,'group-invalid');
 await page.locator('#network-group-name').fill('   ');assert.ok(await page.locator('#network-group-name-error').isVisible());
 await page.locator('#network-group-name').fill('Specialist Training');await submit('#network-group-form');
 const grouped=await persisted(page,s=>s.networkGroups.some(g=>g.name==='Specialist Training'),'Specialist group');
 const group=grouped.networkGroups.find(g=>g.name==='Specialist Training');await page.locator('#modal-container').waitFor({state:'hidden'});
 await page.locator('[data-action="ipam-group-view"][data-view="groups"]').click();
 await page.locator('[data-action="edit-network-group"][data-id="'+group.id+'"]').click();await layout.measure(page,'group-edit');await cancel();
 const beforeNetworks=await state(page);
 await page.evaluate(()=>openSubnetModal(null,'network'));
 const networkForm=page.locator('form[data-form-action="subnet"]');
 await submit('form[data-form-action="subnet"]');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'sub-name');
 for(const id of ['sub-name','sub-cidr','sub-purpose','sub-gateway-state'])assert.equal(await page.locator('#'+id).getAttribute('aria-invalid'),'true');
 await page.locator('#sub-cidr').fill('10.80.0.3/24');
 assert.ok(await page.locator('#sub-cidr-hint').isVisible());assert.equal(await page.locator('#sub-cidr-error').count(),0);
 assert.match(await page.locator('#sub-cidr-hint').textContent(),/Did you mean 10.80.0.0\/24/);
 await submit('form[data-form-action="subnet"]');assert.equal(await page.locator('#sub-cidr-error').count(),0);
 await page.locator('#sub-cidr').fill('10.80.0.0/24');assert.equal(await page.locator('#sub-cidr').getAttribute('aria-invalid'),null);
 await page.locator('#sub-purpose').selectOption('LAN');assert.equal(await page.locator('#sub-purpose').getAttribute('aria-invalid'),null);
 await page.locator('#sub-gateway-state').selectOption('configured');
 await page.locator('#sub-gw').fill('not-an-address');await submit('form[data-form-action="subnet"]');
 assert.equal(await page.locator('#sub-gw').getAttribute('aria-invalid'),'true');assert.equal(await page.locator('#sub-name').getAttribute('aria-invalid'),'true');
 await page.locator('#sub-cidr').fill('fd42::3/64');assert.ok(await page.locator('#sub-cidr-hint').isVisible());
 await submit('form[data-form-action="subnet"]');assert.equal(await page.locator('#sub-cidr-error').count(),0);
 await page.locator('#sub-cidr').fill('fd42::/64');await page.locator('#sub-gw').fill('fd42::1');
 assert.equal(await page.locator('#sub-cidr').getAttribute('aria-invalid'),null);assert.equal(await page.locator('#sub-gw').getAttribute('aria-invalid'),null);
 await page.locator('#sub-gw').fill('invalid');await submit('form[data-form-action="subnet"]');
 await page.locator('#sub-gateway-state').selectOption('none');assert.equal(await page.locator('#sub-gw-error').count(),0);
 await cancel();
 assert.deepEqual(await state(page),beforeNetworks);
 await page.evaluate(()=>openSubnetModal('net-0'));await page.locator('#sub-name').fill('');await page.locator('#sub-cidr').fill('10.0.10.3/24');
 await submit('form[data-form-action="subnet"]');assert.ok(await page.locator('#sub-cidr-hint').isVisible());assert.equal(await page.locator('#sub-cidr-error').count(),0);
 await page.locator('#sub-cidr').fill('10.0.10.0/24');assert.equal(await page.locator('#sub-cidr').getAttribute('aria-invalid'),null);
 await cancel();assert.deepEqual(await state(page),beforeNetworks);
 await page.evaluate(()=>openSubnetModal(null,'container'));await layout.measure(page,'block');
 await submit('form[data-form-action="subnet"]');await layout.measure(page,'block-invalid');
 assert.equal(await page.locator('#sub-cidr').getAttribute('aria-invalid'),'true');
 await page.locator('#sub-name').fill('   ');assert.ok(await page.locator('#sub-name-error').isVisible());
 await page.locator('#sub-name').fill('Specialist Block');assert.equal(await page.locator('#sub-name-error').count(),0);assert.ok(await page.locator('#sub-cidr-error').isVisible());
 await page.locator('#sub-cidr').fill('10.120.0.0/16');assert.equal(await page.locator('#sub-cidr-error').count(),0);
 await submit('form[data-form-action="subnet"]');
 const blocked=await persisted(page,s=>s.subnets.some(n=>n.name==='Specialist Block'),'Specialist block');
 const block=blocked.subnets.find(n=>n.name==='Specialist Block');await page.locator('#modal-container').waitFor({state:'hidden'});
 await page.evaluate(id=>openSubnetModal(id),block.id);await layout.measure(page,'block-edit');
 await page.locator('[data-action="delete-subnet"]').click();await layout.measure(page,'block-delete');
 await page.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await page.locator('#sub-name').inputValue(),block.name);await cancel();
 const addressIdentity=[['#ip-status','#ip-hostname']];
 await page.evaluate(()=>{selectedSubnetId='net-0';openIpModal('10.0.10.40');});
 await layout.measure(page,'individual');await checkAlignedFields(page,addressIdentity,{boundary:[720,721]});await cancel();
 await page.evaluate(()=>openIpModal('10.0.10.20'));
 await layout.measure(page,'owned');await checkAlignedFields(page,addressIdentity,{boundary:[720,721]});await cancel();
 const before=await state(page);
 await page.evaluate(()=>openBulkIpModal('net-0'));await layout.measure(page,'bulk');
 await page.locator('#bulk-start').fill('bad');await page.locator('#bulk-end').fill('bad');
 await submit('form[data-form-action="bulk-ip"]');
 for(const id of ['bulk-start','bulk-end'])assert.ok(await page.locator('#'+id+'-error').isVisible());
 assert.equal(await page.evaluate(()=>document.activeElement.id),'bulk-start');
 await page.locator('#bulk-start').fill('10.0.10.40');assert.equal(await page.locator('#bulk-start-error').count(),0);assert.ok(await page.locator('#bulk-end-error').isVisible());

 await page.locator('#bulk-start').fill('10.0.10.40');await page.locator('#bulk-end').fill('10.0.10.41');
 await submit('form[data-form-action="bulk-ip"]');await layout.measure(page,'bulk-review');
 await page.locator('.ipam-modal-actions [data-action="return-from-bulk-ip-assignment"]').click();
 assert.equal(await page.locator('#bulk-start').inputValue(),'10.0.10.40');await cancel();assert.deepEqual(await state(page),before);
 await page.evaluate(()=>openMultipleSubnets());await page.locator('.ipam-optional-planning > summary').click();
 await page.locator('#subnet-batch-start').fill('bad');await page.locator('#subnet-batch-count').fill('0');
 await submit('#subnet-batch-generator');
 for(const id of ['subnet-batch-start','subnet-batch-count'])assert.equal(await page.locator('#'+id).getAttribute('aria-invalid'),'true');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'subnet-batch-start');
 await page.locator('#subnet-batch-start').fill('10.128.0.0');assert.equal(await page.locator('#subnet-batch-start-error').count(),0);
 assert.ok(await page.locator('#subnet-batch-count-error').isVisible());await page.locator('#subnet-batch-count').fill('2');
 const essentials=[['#subnet-batch-start','#subnet-batch-prefix'],['#subnet-batch-count','#subnet-batch-convention']];
 const optional=[['#subnet-batch-pool','#subnet-batch-group']];
 assert.ok(await page.locator('#subnet-batch-spacing').evaluate(control=>Boolean(
   control.compareDocumentPosition(document.querySelector('.ipam-optional-planning')) & Node.DOCUMENT_POSITION_FOLLOWING)));
 await page.locator('#subnet-batch-organisation').selectOption('new');await layout.measure(page,'planning');
 await checkAlignedFields(page,[...essentials,['#subnet-batch-parent-name','#subnet-batch-parent-cidr'],...optional],{
   wrapLabel:'label[for="subnet-batch-pool"] > span:first-child'
 });
 await page.locator('#subnet-batch-organisation').selectOption('existing');await page.locator('#subnet-batch-existing').selectOption(block.id);
 await layout.measure(page,'planning-existing');
 await checkAlignedFields(page,[['#subnet-batch-organisation','#subnet-batch-existing'],...optional]);
 await page.locator('#subnet-batch-start').fill('10.120.1.0');await page.locator('#subnet-batch-count').fill('2');
 await submit('#subnet-batch-generator');await layout.measure(page,'preview');
 await submit('#subnet-batch-preview');await layout.measure(page,'preview-invalid');
 assert.equal(await page.locator('#subnet-batch-preview [aria-invalid="true"]').count(),6);
 assert.ok(await page.locator('#subnet-batch-preview [aria-invalid="true"]').evaluateAll(fields=>fields.every(field=>(field.getAttribute('aria-describedby')||'').split(/\s+/).some(id=>document.getElementById(id)?.classList.contains('ipam-field-error'))))); 
 assert.deepEqual(await state(page),before);
 await page.locator('#subnet-batch-back').click();assert.equal(await page.locator('#subnet-batch-existing').inputValue(),block.id);
 assert.equal(await page.locator('#subnet-batch-start').inputValue(),'10.120.1.0');await cancel();assert.deepEqual(await state(page),before);
 layout.finish();console.log('IPAM specialist forms: all 15 states passed.');
}
// Current cause and range wording follow both sides of a submitted gateway
// validation, including the temporarily inapplicable range during CIDR repair.
async function checkNetworkErrorTransitions({page,context,address}){
 const session=await(await context.request.get(address+'/api/session')).json();
 const ipv6={id:'validation-v6',kind:'network',name:'Fictional IPv6 network',cidr:'fd42::/64',purpose:'LAN',gatewayState:'none'};
 const create=await context.request.post(address+'/api/ipam/subnets/save',{headers:{Origin:address,'X-CSRF-Token':session.csrf_token},data:{changes:[{collection:'subnets',id:ipv6.id,record:ipv6,expected:null}],expectedVlans:[]}});
 assert.equal(create.status(),200,await create.text());
 await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
 const saved=await state(page);
 let writes=0;const count=r=>{if(r.method()==='POST'&&r.url().endsWith('/api/ipam/subnets/save'))writes++;};
 page.on('request',count);
 const form=page.locator('form[data-form-action="subnet"]'),name=page.locator('#sub-name'),cidr=page.locator('#sub-cidr'),gateway=page.locator('#sub-gw'),status=page.locator('#sub-gateway-state');
 const submit=()=>form.evaluate(f=>f.requestSubmit());
 const message=async(field,expected)=>{
  assert.equal(await field.getAttribute('aria-invalid'),'true');
  const messages=await field.evaluate(control=>(control.getAttribute('aria-describedby')||'').split(/\s+/).map(id=>document.getElementById(id)).filter(h=>h&&!h.hidden&&h.hasAttribute('data-validation-message')).map(h=>h.textContent));
  assert.equal(messages.length,1,JSON.stringify(messages));assert.match(messages[0],expected);
 };
 for(const edit of [false,true])for(const family of [4,6]){
  await page.setViewportSize({width:family===4?1440:390,height:900});
  await page.evaluate(({edit,family})=>{caffootSetTheme(family===4?'light':'dark');switchTab('ipam');openSubnetModal(edit?(family===4?'net-0':'validation-v6'):null,'network');},{edit,family});
  const first=family===4?'10.80.0.0/24':'fd42::/64',second=family===4?'10.81.0.0/24':'fd43::/64';
  const malformed=family===4?'10.81.0.3/24':'fd43::3/64';
  const outside=family===4?'10.90.0.2':'fd44::1',inside=family===4?'10.81.0.2':'fd43::1';
  await name.fill('');await cidr.fill(first);await page.locator('#sub-purpose').selectOption('LAN');
  await status.selectOption('configured');await gateway.fill('bad');
  await submit();await message(name,/Enter a subnet name/);await message(gateway,/gateway address for this subnet/);
  await gateway.fill(outside);await message(gateway,new RegExp('within '+first.replaceAll('.','\\.')));
  await cidr.fill(second);await message(gateway,new RegExp('within '+second.replaceAll('.','\\.')));
  await cidr.press('Tab');await message(gateway,new RegExp('within '+second.replaceAll('.','\\.')));
  await cidr.fill(malformed);await submit();await message(cidr,/aligned|boundary/);
  await cidr.fill('');await message(cidr,/aligned IPv4/);
  assert.equal(await form.locator('#sub-cidr-error').count(),0,'Specific CIDR hint is the sole owner');
  await cidr.fill(second);assert.equal(await cidr.getAttribute('aria-invalid'),null);
  await message(gateway,new RegExp('within '+second.replaceAll('.','\\.')));
  await gateway.fill(inside);assert.equal(await gateway.getAttribute('aria-invalid'),null);
  // The applicable configured gateway returns after other gateway states.
  await gateway.fill(outside);await message(gateway,/within/);
  for(const other of ['none','unknown']){
   await status.selectOption(other);assert.equal(await gateway.getAttribute('aria-invalid'),null);
   await status.selectOption('configured');await message(gateway,/within/);
  }
  await message(name,/Enter a subnet name/);
  const existing=saved.subnets.find(n=>n.kind!=='container'&&n.id!==(edit?(family===4?'net-0':'validation-v6'):null));
  await name.fill(existing.name);await message(name,/name already exists/);
  await name.fill(' ');await message(name,/Enter a subnet name/);
  await name.fill('Fictional valid network');assert.equal(await name.getAttribute('aria-invalid'),null);
  assert.equal(writes,0);await page.evaluate(()=>closeModal(true));
 }
 assert.deepEqual((await state(page)).subnets,saved.subnets);page.off('request',count);
 console.log('IPv4/IPv6 Add/Edit gateway, CIDR, name transitions and zero writes passed.');
}

if(require.main===module)run(checkSpecialistForms).then(()=>run(checkNetworkErrorTransitions)).catch(error=>{console.error(error);process.exitCode=1});
module.exports={checkSpecialistForms,checkNetworkErrorTransitions};
