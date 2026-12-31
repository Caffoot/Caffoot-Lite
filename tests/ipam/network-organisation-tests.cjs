// Exercise only the approved network organisation and gateway workflows.
const assert = require('node:assert/strict');
const {run, state, persisted} = require('../fixtures/browser-session.cjs');

const {checkNativeSelectCaption} = require('../fixtures/ui-layout.cjs');

async function checkOrganisation({page, context, address}) {
  await page.evaluate(()=>switchTab('ipam'));
  const original=await state(page);
  // The same validation and uncertainty remain readable in both themes and widths.
  for(const theme of ['light','dark'])for(const width of [1440,390]){
    await page.setViewportSize({width,height:950});
    await page.evaluate(theme=>{caffootSetTheme(theme);openSubnetModal();},theme);
    const toast=await page.locator('#toast-message').textContent();
    await page.locator('form[data-form-action="subnet"]').evaluate(form=>form.requestSubmit());
    assert.equal(await page.evaluate(()=>document.activeElement.id),'sub-name');
    assert.equal(await page.locator('.ipam-field-error').count(),4);
    for(const id of ['sub-name','sub-cidr','sub-purpose','sub-gateway-state'])assert.equal(await page.locator('#'+id).getAttribute('aria-invalid'),'true');
    assert.equal(await page.locator('[data-form-error]').textContent(),'');
    assert.equal(await page.locator('#toast-message').textContent(),toast);
    await page.addScriptTag({path:process.env.CAFFOOT_AXE_SOURCE||require.resolve('axe-core/axe.min.js')});
    const contrast=await page.evaluate(()=>axe.run(document.querySelector('#modal-content'),{runOnly:{type:'rule',values:['color-contrast']}}));
    assert.deepEqual(contrast.violations,[],theme+' '+width+' form contrast');
    // Axe cannot resolve the existing select-arrow image. Measure the solid
    // painted control and text colours without changing the rendered styles.
    for(const result of contrast.incomplete)for(const node of result.nodes){
      if(node.target.length===1&&['#sub-name-error','#sub-cidr-error','#sub-purpose-error','#sub-gateway-state-error'].includes(node.target[0])){
        // Axe may not resolve a multi-line message inside the existing label. Check rendered
        // text hit geometry and the actual opaque modal background rather than omitting it.
        const measured=await page.locator(node.target[0]).evaluate(element=>{
          element.scrollIntoView({block:'center'});
          const range=document.createRange();range.selectNodeContents(element);
          const rects=[...range.getClientRects()];
          let background=element;
          while(background&&getComputedStyle(background).backgroundColor==='rgba(0, 0, 0, 0)')background=background.parentElement;
          const hits=rects.every(r=>{const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return hit===element||element.contains(hit);});
          return {fg:getComputedStyle(element).color,bg:getComputedStyle(background).backgroundColor,hits,rects:rects.length};
        });
        const lum=colour=>colour.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
        const fg=lum(measured.fg),bg=lum(measured.bg);
        assert.ok(measured.rects>0&&measured.hits&&(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)>=4.5,JSON.stringify({theme,width,target:node.target,measured}));
        continue;
      }
      assert.ok(node.target.every(selector=>['#sub-purpose','#sub-gateway-state'].includes(selector)), 'Unexpected unmeasured contrast '+JSON.stringify(node.target));
      const colours=await page.locator(node.target[0]).evaluate(element=>{
        const style=getComputedStyle(element);
        return {foreground:style.color,background:style.backgroundColor,opacity:style.opacity,padding:style.paddingRight};
      });
      const rgb=value=>value.match(/[\d.]+/g).map(Number);
      const foreground=rgb(colours.foreground),background=rgb(colours.background);
      assert.ok(background.length===3||background[3]===1,'Opaque painted background');
      assert.equal(colours.opacity,'1');assert.ok(parseFloat(colours.padding)>=32,'Arrow outside text area');
      const luminance=values=>values.slice(0,3).map(v=>v/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[0.2126,0.7152,0.0722][i],0);
      const fg=luminance(foreground),bg=luminance(background),ratio=(Math.max(fg,bg)+0.05)/(Math.min(fg,bg)+0.05);
      assert.ok(ratio>=4.5,theme+' '+width+' '+node.target[0]+' text contrast '+ratio);
    }
    await page.locator('#sub-name').fill('Fictional isolated network');
    await page.locator('#sub-cidr').fill('10.95.0.0/27');
    await page.locator('form[data-form-action="subnet"]').evaluate(form=>form.requestSubmit());
    assert.equal(await page.evaluate(()=>document.activeElement.id),'sub-purpose');
    await page.locator('#sub-purpose').selectOption('Management');
    await page.locator('#sub-gateway-state').selectOption('unknown');
    assert.ok(await page.locator('#sub-gw').isHidden());
    assert.match(await page.locator('#sub-gateway-state-hint').textContent(),/recorded inventory only/);
    assert.equal(await page.locator('#sub-name').inputValue(),'Fictional isolated network');
    await page.locator('#sub-gateway-state').focus();await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.parentElement.id),'sub-optional-details');
    await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Cancel');
    await page.keyboard.press('Shift+Tab');await page.keyboard.press('Enter');await page.waitForFunction(()=>document.getElementById('sub-optional-details').open&&!document.getElementById('sub-vlan').disabled);await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'sub-vlan');
    assert.ok(await page.locator('#modal-content button[type="submit"]').isVisible());
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.evaluate(()=>closeModal(true));
  }
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(()=>{caffootSetTheme('light');activeIpamTab='manage';renderContent();});
  await page.locator('[data-action="create-network-group"]').click();
  await page.locator('#network-group-name').fill('Fictional Head Office');
  await page.locator('#network-group-description').fill('Training networks in different ranges');
  await page.locator('#network-group-form').evaluate(form=>form.requestSubmit());
  const grouped=await persisted(page,s=>s.networkGroups.some(g=>g.name==='Fictional Head Office'),'Create Network Group');
  const group=grouped.networkGroups.find(g=>g.name==='Fictional Head Office');
  assert.deepEqual(grouped.subnets,original.subnets);
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.locator('[data-action="create-ipam-block"]').click();
  assert.ok(await page.locator('#sub-kind').isHidden());
  await page.locator('#sub-name').fill('Fictional office space');
  await page.locator('#sub-cidr').fill('10.95.0.0/16');
  await page.locator('form[data-form-action="subnet"]').evaluate(form=>form.requestSubmit());
  const blocks=await persisted(page,s=>s.subnets.some(n=>n.name==='Fictional office space'),'Create IP Address Block');
  const block=blocks.subnets.find(n=>n.name==='Fictional office space');
  await page.locator('#modal-container').waitFor({state:'hidden'});
  for(const [index,gatewayState] of ['none','unknown','configured'].entries()){
    await page.locator('.ipam-header-actions [data-action="open-subnet-modal"]').click();
    await page.locator('#sub-name').fill('Fictional state '+gatewayState);
    await page.locator('#sub-cidr').fill('10.95.'+index+'.0/27');
    await page.locator('#sub-purpose').selectOption(index===1?'VPN':'LAN');
    await page.locator('#sub-gateway-state').selectOption(gatewayState);
    if(gatewayState==='configured')await page.locator('#sub-gw').fill('10.95.2.1');
    await page.locator('#sub-optional-details > summary').click();
    await page.locator('#sub-network-group').selectOption(group.id);
    if(index===0)await page.locator('#sub-parent').selectOption(block.id);
    await page.locator('form[data-form-action="subnet"]').evaluate(form=>form.requestSubmit());
    const current=await persisted(page,s=>s.subnets.some(n=>n.name==='Fictional state '+gatewayState),'Gateway '+gatewayState);
    const network=current.subnets.find(n=>n.name==='Fictional state '+gatewayState);
    assert.equal(network.gatewayState,gatewayState);
    if(gatewayState!=='configured')assert.equal(Object.hasOwn(network,'gateway'),false);
    await page.locator('#modal-container').waitFor({state:'hidden'});
  }
  let current=await state(page);
  const first=current.subnets.find(n=>n.gatewayState==='none');
  const members=current.subnets.filter(n=>n.networkGroupId===group.id);
  assert.equal(members.length,3);
  await page.locator('[data-action="ipam-group-view"][data-view="groups"]').click();
  assert.equal(await page.locator('#ipam-managed-blocks [data-action="edit-subnet"]').count(),current.subnets.filter(n=>(n.kind||'network')==='network').length);
  await page.locator('[data-action="ipam-group-view"][data-view="blocks"]').click();
  assert.match(await page.locator('#ipam-managed-blocks').textContent(),/Unassigned Networks/);
  await page.locator('[data-action="ipam-group-view"][data-view="groups"]').click();
  await page.locator('[data-action="edit-network-group"][data-id="'+group.id+'"]').click();
  await page.locator('#network-group-name').fill('Fictional Warehouse');
  await page.locator('#network-group-form').evaluate(form=>form.requestSubmit());
  current=await persisted(page,s=>s.networkGroups.some(g=>g.id===group.id&&g.name==='Fictional Warehouse'),'Rename group');
  assert.deepEqual(current.subnets.filter(n=>n.networkGroupId===group.id),members);
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.evaluate(()=>openMultipleSubnets());
  await page.locator('.ipam-optional-planning > summary').click();
  assert.equal(await page.locator('#subnet-batch-group').inputValue(),'');
  await page.locator('#subnet-batch-group').selectOption(group.id);
  await page.locator('#subnet-batch-start').fill('10.96.0.0');await page.locator('#subnet-batch-count').fill('2');
  await page.locator('#subnet-batch-generator').evaluate(form=>form.requestSubmit());
  assert.ok(await page.evaluate(id=>getSubnetBatchRecords().every(record=>record.networkGroupId===id&&record.gatewayState===''),group.id));
  const previewRows=page.locator('[data-subnet-row]');
  for(let index=0;index<2;index++){
    await previewRows.nth(index).locator('[data-subnet-field=name]').fill('Fictional gateway batch '+index);
    await previewRows.nth(index).locator('[data-subnet-field=purpose]').selectOption('LAN');
    await previewRows.nth(index).locator('[data-subnet-field=gatewayState]').selectOption('configured');
    await previewRows.nth(index).locator('[data-subnet-field=gateway]').fill(index?'192.0.2.1':'10.96.0.2');
  }
  await page.locator('#subnet-batch-preview').evaluate(form=>form.requestSubmit());
  assert.equal(await page.locator('.ipam-field-error').count(),1);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'subnet-row-1-gateway');
  assert.deepEqual((await state(page)).subnets,current.subnets);
  await page.locator('#subnet-batch-back').click();
  await page.locator('#subnet-batch-generator').evaluate(form=>form.requestSubmit());
  assert.equal(await page.locator('[data-subnet-row="0"] [data-subnet-field=gateway]').inputValue(),'10.96.0.2');
  assert.equal(await page.locator('[data-subnet-row="1"] [data-subnet-field=gateway]').inputValue(),'192.0.2.1');
  await page.locator('[data-subnet-row="1"] [data-subnet-field=gateway]').fill('10.96.1.1');
  const batchProof=await(await context.request.get(address+'/api/session')).json();
  const collision={id:'concurrent-network',name:'Fictional concurrent network',kind:'network',cidr:'10.96.0.0/24',purpose:'LAN',gatewayState:'none'};
  const collisionResult=await context.request.post(address+'/api/ipam/subnets/save',{headers:{Origin:address,'X-CSRF-Token':batchProof.csrf_token},data:{changes:[{collection:'subnets',id:collision.id,record:collision,expected:null}],expectedVlans:[]}});
  assert.equal(collisionResult.status(),200,await collisionResult.text());
  const rejected=page.waitForResponse(response=>response.url()===address+'/api/ipam/subnets/save'&&response.status()===400);
  await page.locator('#subnet-batch-preview').evaluate(form=>form.requestSubmit());await rejected;
  // Failure reconciliation also reads the current inventory before presenting
  // the server's mapped row feedback. Observe the completed save, not a transient row hint.
  await page.waitForFunction(()=>document.querySelector('#subnet-batch-preview')?.dataset.saving!== 'true');
  await page.locator('#subnet-row-0-cidr[aria-invalid="true"]').waitFor();
  assert.equal(await page.locator('#subnet-batch-preview [data-form-error]').textContent(),'');
  assert.equal((await state(page)).subnets.filter(network=>network.name.startsWith('Fictional gateway batch')).length,0);
  assert.equal(await page.locator('[data-subnet-row="0"] [data-subnet-field=name]').inputValue(),'Fictional gateway batch 0');
  await page.evaluate(()=>closeModal(true));
  // A changed membership rejects a deletion based on an older review.
  const proof=await (await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':proof.csrf_token};
  const stale=await context.request.post(address+'/api/ipam/network-groups/save',{headers,data:{id:group.id,record:null,expected:{...group,name:'Fictional Warehouse'},expectedMembers:[]}});
  assert.equal(stale.status(),400);
  const noProof=await context.request.post(address+'/api/ipam/network-groups/save',{headers:{Origin:address},data:{id:group.id,record:null,expected:null,expectedMembers:[]}});
  assert.equal(noProof.status(),403);
  assert.equal((await state(page)).networkGroups.length,1);
  await page.locator('[data-action="edit-network-group"][data-id="'+group.id+'"]').click();
  page.once('dialog',dialog=>{assert.match(dialog.message(),/3 networks will become ungrouped/);void dialog.accept();});
  await page.locator('#network-group-delete').click();
  const ungrouped=await persisted(page,s=>s.networkGroups.length===0,'Delete group');
  assert.equal(ungrouped.subnets.find(n=>n.id===first.id).parentId,block.id);
  assert.ok(ungrouped.subnets.every(n=>!n.networkGroupId));
  assert.deepEqual(ungrouped.ipAllocations,original.ipAllocations);
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  assert.deepEqual((await state(page)).subnets,ungrouped.subnets);
  // Subnet selection precedes its optional filter and keeps an obvious reset.
  await page.evaluate(()=>{switchTab('devices');openDeviceModal();});
  await page.getByRole('tab',{name:'Networking',exact:true}).click();
  assert.ok(await page.locator('#dev-subnet').evaluate(subnet=>!!(subnet.compareDocumentPosition(document.getElementById('dev-block'))&Node.DOCUMENT_POSITION_FOLLOWING)));
  await page.locator('#dev-block').selectOption(block.id);
  const blockBox=await page.locator('#dev-block').boundingBox();
  for(const key of ['#dev-vlan','[data-action="device-show-all-networks"]']){
    const control=await page.locator(key).boundingBox();
    assert.equal(control.y,blockBox.y);
    assert.equal(control.height,blockBox.height);
  }
  await page.locator('[data-action="device-show-all-networks"]').click();
  assert.equal(await page.locator('#dev-block').inputValue(),'');
  await page.locator('#dev-subnet').selectOption(ungrouped.subnets.find(n=>n.gatewayState==='unknown').id);
  assert.match(await page.locator('#dev-ip-hint').textContent(),/recorded inventory only/);
  const reservation=page.locator('#dev-reservation');
  const dimensions=await reservation.boundingBox();
  const addressDimensions=await page.locator('#dev-ip').boundingBox();
  assert.equal(dimensions.height,addressDimensions.height);
  assert.ok(await reservation.isVisible());
  assert.equal(await reservation.locator('option[value="dhcp"]').textContent(),'DHCP Reservation');
  assert.equal(await page.locator('#device-fixed-dhcp-control').isVisible(),false);
  await page.evaluate(()=>closeModal(true));
  await page.setViewportSize({width:390,height:700});
  await page.evaluate(()=>{activeIpamTab='overview';switchTab('ipam');});
  await page.locator('[data-action="ipam-open-block"][data-id="'+block.id+'"]').click();
  const summary=page.locator('[data-ipam-hierarchy-block="'+block.id+'"][open] > summary:focus');
  await summary.waitFor();
  assert.ok(await summary.evaluate(item=>{
    const box=item.getBoundingClientRect();
    return scrollY>0 && box.top>=0 && box.bottom<=innerHeight;
  }));
  console.log('Network Groups, gateway states, persistence, CSRF, field focus and four theme/viewport contrast checks passed.');
}
async function checkGroupCorrections({page, context, address, tmp, python}) {
  const proof=await (await context.request.get(address+'/api/session')).json();
  const record={id:'concurrent-group',name:'Fictional Straße',description:''};
  const created=await context.request.post(address+'/api/ipam/network-groups/save',{
    headers:{Origin:address,'X-CSRF-Token':proof.csrf_token},
    data:{id:record.id,record,expected:null,expectedMembers:[]}
  });
  assert.equal(created.status(),200,await created.text());
  await page.evaluate(()=>openNetworkGroupModal());
  const name=page.locator('#network-group-name'),description=page.locator('#network-group-description');
  const form=page.locator('#network-group-form');
  await name.fill('Fictional STRASSE');
  await description.fill('Keep this fictional draft');
  await form.evaluate(element=>element.requestSubmit());
  await form.locator('#network-group-name-error').waitFor();
  assert.equal(await name.getAttribute('aria-invalid'),'true');
  assert.equal(await name.getAttribute('aria-describedby'),'network-group-name-error');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'network-group-name');
  assert.equal(await form.locator('[data-form-error]').textContent(),'');
  assert.deepEqual((await state(page)).networkGroups,[record]);
  assert.equal(await description.inputValue(),'Keep this fictional draft');
  await description.fill('Keep this corrected draft');
  assert.equal(await name.getAttribute('aria-invalid'),'true');
  await name.fill('   ');assert.equal(await form.locator('#network-group-name-error').textContent(),'Enter a Network Group name.');
  await name.fill('Fictional STRASSE');assert.match(await form.locator('#network-group-name-error').textContent(),/already exists/);
  await name.fill('Fictional Workshop');
  assert.equal(await name.getAttribute('aria-invalid'),null);
  await form.evaluate(element=>element.requestSubmit());
  await page.locator('#modal-container').waitFor({state:'hidden'});
  const saved=await state(page);
  assert.equal(saved.networkGroups.find(group=>group.name==='Fictional Workshop').description,'Keep this corrected draft');
  await page.evaluate(()=>openNetworkGroupModal());
  await form.evaluate(element=>element.requestSubmit());
  assert.equal(await form.locator('#network-group-name-error').textContent(),'Enter a Network Group name.');
  await name.fill('fictional workshop');assert.match(await form.locator('#network-group-name-error').textContent(),/already exists/);
  await name.fill('   ');assert.equal(await form.locator('#network-group-name-error').textContent(),'Enter a Network Group name.');
  await name.fill('Fictional new group');assert.equal(await form.locator('#network-group-name-error').count(),0);
  assert.deepEqual((await state(page)).networkGroups,saved.networkGroups);
  await page.evaluate(()=>closeModal(true));
  await page.evaluate(id=>openNetworkGroupModal(id),record.id);
  const newer={...record,description:'Changed by another administrator'};
  const updated=await context.request.post(address+'/api/ipam/network-groups/save',{
    headers:{Origin:address,'X-CSRF-Token':proof.csrf_token},
    data:{id:record.id,record:newer,expected:record,expectedMembers:[]}
  });
  assert.equal(updated.status(),200,await updated.text());
  await description.fill('Keep this stale draft');
  await form.evaluate(element=>element.requestSubmit());
  await form.locator('[data-form-error].is-visible').waitFor();
  assert.match(await form.locator('[data-form-error]').textContent(),/members changed/);
  assert.equal(await form.locator('[aria-invalid]').count(),0);
  assert.equal(await description.inputValue(),'Keep this stale draft');
  assert.deepEqual((await state(page)).networkGroups.find(group=>group.id===record.id),newer);
  await page.evaluate(()=>closeModal(true));

  // Simulate inconsistent saved records only in this disposable browser database.
  await page.evaluate(()=>switchTab('settings'));
  await page.locator('[data-action="select-settings-tab"][data-tab="maintenance"]').click();
  const safetyButton=page.locator('[data-action="check-inventory-safety"]');
  const safetyStatus=page.locator('#safety-status'),safetyResult=page.locator('#safety-result');
  const unexpectedDialogs=[];
  const unexpectedDialog=async dialog=>{
    unexpectedDialogs.push(dialog.message());
    await dialog.dismiss();
  };
  page.on('dialog',unexpectedDialog);
  const checkSafety=async (status, finding)=>{
    await safetyButton.click();
    await page.waitForFunction(({status,finding})=>
      document.getElementById('safety-status')?.textContent===status &&
      document.getElementById('safety-result')?.textContent.includes(finding) &&
      !document.querySelector('[data-action="check-inventory-safety"]')?.disabled,
      {status,finding},{timeout:15000});
    assert.ok(await safetyStatus.isVisible());
    assert.ok(await safetyResult.isVisible());
    assert.equal(await safetyStatus.innerText(),status);
    assert.ok((await safetyResult.innerText()).includes(finding));
    assert.deepEqual(unexpectedDialogs,[],'Inventory Safety Check must not open a popup');
    console.log('Network Organisation safety: '+status+' — '+finding);
  };
  try {
    await checkSafety('Passed','IPAM records checked');
    const db=tmp+'/inventory.sqlite3';
    python(`import json, sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    identifier, raw = db.execute('SELECT id, record_json FROM inventory_subnets LIMIT 1').fetchone()
    record = json.loads(raw)
    record['networkGroupId'] = 'missing-group'
    db.execute('UPDATE inventory_subnets SET record_json=? WHERE id=?', (json.dumps(record), identifier))`,[db]);
    await checkSafety('Action Required','Choose an existing Network Group');
    python(`import json, sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    record = dict(id='duplicate-group', name='Fictional STRASSE')
    db.execute('INSERT INTO inventory_network_groups VALUES(?,?,?)', (record['id'], json.dumps(record), 100))`,[db]);
    await checkSafety('Action Required','A Network Group with this name or reference already exists');
  } finally {
    page.off('dialog',unexpectedDialog);
  }
  console.log('Network Group field focus, draft retry and Inventory Safety Check regressions passed.');
}

async function checkSearchableNetworkChoices({page,context,address}){
  const session=await (await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const save=async(path,data)=>{
    const response=await context.request.post(address+'/api/ipam/'+path+'/save',{headers,data});
    assert.equal(response.status(),200,await response.text());
  };
  const name='Fictional Long Branch Office Infrastructure Management ';
  const blocks=Array.from({length:10},(_,index)=>({
    id:'block-'+index,kind:'container',cidr:'10.'+(100+index)+'.0.0/16',name:name+(100+index)
  }));
  await save('subnets',{changes:blocks.map(record=>({collection:'subnets',id:record.id,record,expected:null})),expectedVlans:[]});
  await page.setViewportSize({width:320,height:844});
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>{switchTab('ipam');openSubnetModal();});
  const button=id=>page.locator('#'+id+' + .caffoot-select-host button');
  const choose=async(id,text)=>{
    await button(id).scrollIntoViewIfNeeded();
    await button(id).click();
    const search=page.locator('.caffoot-search-input:visible');
    await search.fill(text);await search.press('ArrowDown');await page.keyboard.press('Enter');
  };
  const checkError=async id=>{
    const trigger=button(id);
    await page.locator('#'+id+'-error').waitFor();
    assert.equal(await page.locator('#'+id).getAttribute('aria-invalid'),'true');
    assert.equal(await trigger.getAttribute('aria-invalid'),'true');
    assert.ok(await trigger.evaluate((control,id)=>{
      const label=control.closest('label').getBoundingClientRect(),edge=control.getBoundingClientRect();
      const hint=control.parentElement.nextElementSibling;
      return document.activeElement===control&&hint.id===id+'-error'&&
        control.getAttribute('aria-describedby').split(' ').includes(hint.id)&&
        control.getAttribute('aria-describedby').split(' ').includes(control.querySelector('span').id)&&
        edge.right<=label.right+1&&control.querySelector('svg').getBoundingClientRect().right<=edge.right&&
        control.querySelector('svg').getBoundingClientRect().height>=12;
    },id));
    assert.equal(await page.locator('#modal-content .ipam-field-error').count(),1);
    assert.equal(await page.locator('#modal-content [data-form-error]').textContent(),'');
  };
  await page.fill('#sub-name','Fictional Branch');
  await page.fill('#sub-cidr','10.200.0.0/24');
  await page.selectOption('#sub-purpose','LAN');await page.selectOption('#sub-gateway-state','none');
  await page.click('#sub-optional-details > summary');
  await choose('sub-parent',blocks[0].name);
  // Compare the ordinary borders after a theme change, away from hover and focus.
  await page.mouse.move(1,1);
  await page.locator('#sub-name').focus();
  for(const theme of ['dark','light']){
    await page.evaluate(theme=>caffootSetTheme(theme),theme);
    const border=control=>getComputedStyle(control).borderTopColor;
    assert.equal(await button('sub-parent').evaluate(border),await page.locator('#sub-purpose').evaluate(border));
  }
  await page.click('#modal-content [type="submit"]');
  await checkError('sub-parent');
  await page.fill('#sub-name','Fictional Office');
  assert.match(await page.textContent('#sub-parent-error'),/strictly inside/);
  await choose('sub-parent',blocks[1].name);
  assert.equal(await page.locator('#sub-parent-error').count(),1);
  await checkError('sub-parent');
  assert.match(await page.textContent('#sub-parent-error'),/10\.101\.0\.0\/16/);
  await choose('sub-parent','No IP Address Block');
  assert.equal(await button('sub-parent').getAttribute('aria-invalid'),null);
  assert.equal(await page.locator('#sub-parent-error').count(),0);
  await page.click('#modal-content [type="submit"]');
  await persisted(page,s=>s.subnets.some(item=>item.cidr==='10.200.0.0/24'&&!item.parentId&&item.name==='Fictional Office'),'Corrected parent');
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.evaluate(()=>openMultipleSubnets());
  await page.fill('#subnet-batch-start','10.201.0.0');await page.fill('#subnet-batch-count','2');
  await page.click('#subnet-batch-generator summary');
  await page.selectOption('#subnet-batch-organisation','existing');
  await choose('subnet-batch-existing',blocks[0].name);
  await page.click('#subnet-batch-generator [type="submit"]');
  await checkError('subnet-batch-existing');
  assert.equal(await page.locator('#subnet-batch-preview').count(),0);
  await choose('subnet-batch-existing',blocks[1].name);
  assert.equal(await page.locator('#subnet-batch-existing-error').count(),1);
  await checkError('subnet-batch-existing');
  assert.match(await page.textContent('#subnet-batch-existing-error'),/10\.101\.0\.0\/16/);
  await checkNativeSelectCaption(page.locator('#subnet-batch-organisation'),'Use An Existing IP Address Block');
  // The first child fits. The second crosses the boundary with this spacing.
  await page.fill('#subnet-batch-start','10.100.250.0');
  await page.selectOption('#subnet-batch-spacing','tenth');
  await choose('subnet-batch-existing',blocks[0].name);
  assert.equal(await page.locator('#subnet-batch-existing-error').count(),1);
  await checkError('subnet-batch-existing');
  await page.selectOption('#subnet-batch-spacing','consecutive');
  assert.equal(await page.locator('#subnet-batch-existing-error').count(),0);
  assert.equal(await button('subnet-batch-existing').getAttribute('aria-invalid'),null);
  await page.click('#subnet-batch-generator [type="submit"]');
  await page.locator('#subnet-batch-preview').waitFor();
  assert.equal(await page.locator('[data-subnet-row]').count(),2);
}
if(require.main===module)run(checkGroupCorrections).then(()=>run(checkOrganisation)).then(()=>run(checkSearchableNetworkChoices))
  .catch(error=>{console.error(error);process.exitCode=1;});
module.exports={checkOrganisation,checkGroupCorrections,checkSearchableNetworkChoices};
