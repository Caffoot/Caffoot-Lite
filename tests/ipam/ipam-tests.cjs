// Check native subnet controls, preview-only actions and the saved IPAM interface.
const assert = require('node:assert/strict');
const path = require('node:path');
const {run, state, persisted} = require('../fixtures/browser-session.cjs');
const {layoutSuite} = require('../fixtures/ui-layout.cjs');

async function checkNativeIpam({page}) {
  await page.evaluate(() => {switchTab('ipam'); openSubnetModal();});
  assert.deepEqual(await page.locator('#sub-kind option').evaluateAll(options => options.map(option => option.value)), ['network', 'container']);
  assert.equal(await page.locator('#main-content .ipam-tabs [aria-selected="true"]').count(), 1);
  assert.equal(await page.locator('#main-content .subnav, #main-content .footer, #modal-container .subnav, #modal-container .footer').count(), 0);
  assert.equal(await page.locator('#sub-gateway-state').inputValue(), '');
  assert.ok(await page.locator('#sub-gw').isHidden());
  await page.locator('#sub-gateway-state').selectOption('configured');
  assert.ok(await page.locator('#sub-gw').isEnabled());
  assert.notEqual(await page.locator('#sub-gw').getAttribute('required'), null);
  await page.locator('#sub-gateway-state').selectOption('none');
  assert.ok(await page.locator('#sub-gw').isDisabled());
  await page.evaluate(() => {closeModal(true);openSubnetModal(null,'container');});
  assert.ok(await page.locator('#sub-gw').isDisabled());
  assert.ok(await page.locator('#sub-vlan').isDisabled());
  await page.locator('#sub-name').fill('Discarded block');
  await page.locator('#modal-content [data-action="cancel-subnet-modal"]').first().click();
  await page.locator('#discard-dialog').getByRole('button', {name: 'Discard Changes', exact: true}).click();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  await page.getByRole('tab', {name: 'IP Addresses', exact: true}).click();
  const summary = page.locator('#ipam-network-identity .ipam-network-details');
  await summary.waitFor();
  assert.deepEqual(await summary.locator('dt').allTextContents(), ['Purpose', 'Gateway', 'IP Address Block', 'Subnet Mask', 'Usable Range']);
  assert.equal(await summary.locator('dd').count(), 5);
  assert.ok((await summary.locator('dd').allTextContents()).every(value => value.trim()));
  assert.equal(await summary.locator('dd').first().evaluate(value => getComputedStyle(value).fontSize), '14px');
  assert.ok(await page.locator('#ipam-util [role="progressbar"]').isVisible());
}

async function checkAllocationColours(page, subnetId) {
  const originalTheme=await page.evaluate(()=>localStorage.getItem('caffoot_theme_preference')||'system');
  const palettes={
    light:{available:['rgb(241, 245, 249)','rgb(71, 85, 105)'],assigned:['rgb(243, 232, 255)','rgb(107, 33, 168)'],reserved:['rgb(254, 243, 199)','rgb(133, 77, 14)'],'dhcp-pool':['rgb(219, 234, 254)','rgb(30, 64, 175)']},
    dark:{available:['rgb(51, 65, 85)','rgb(226, 232, 240)'],assigned:['rgb(88, 28, 135)','rgb(243, 232, 255)'],reserved:['rgb(113, 63, 18)','rgb(254, 243, 199)'],'dhcp-pool':['rgb(30, 58, 138)','rgb(219, 234, 254)']}
  };
  const selectSubnet=id=>page.evaluate(id=>{
    switchTab('ipam');selectedSubnetId=id;activeIpamTab='addresses';ipViewRange='all';
    ipamStatusFilter='All';ipamAddressSearch='';renderContent();
  },id);
  async function check(ip,status,theme) {
    const card=page.locator('.ipam-address-card.'+status+'[data-ip="'+ip+'"]');
    await card.waitFor();
    const colours=await card.evaluate(element=>{
      const style=getComputedStyle(element);
      return [style.backgroundColor,style.color];
    });
    assert.deepEqual(colours,palettes[theme][status],theme+' '+ip+' '+status);
  }
  try {
    for(const theme of ['light','dark']){
      await page.evaluate(value=>caffootSetTheme(value),theme);
      await selectSubnet(subnetId);
      await check('10.80.0.1','reserved',theme);
      await check('10.80.0.2','reserved',theme);
      await check('10.80.0.5','available',theme);
      await check('10.80.0.100','dhcp-pool',theme);
      await selectSubnet('net-0');
      await check('10.0.10.20','assigned',theme);
    }
  } finally {
    await page.evaluate(value=>caffootSetTheme(value),originalTheme);
    await selectSubnet(subnetId);
  }
}

async function checkIpam(session) {
  const select=id=>id+', '+id+'[data-caffoot-search="true"].caffoot-search-native + .caffoot-select-host > button.caffoot-search-trigger';
  const field={count:1,size:{height:42}};
  const fixture=(required,title,action,cancel,extra,measured=false,ordinarySubnet=false)=>({
    root:'#modal-content.ipam-modal',required,role:'IPAM editor',
    source:'interface/screens/ipam.html:376-449,488-515; interface/styles/components.css:427-436,727-740',
    ...(measured?{cap:ordinarySubnet?1030:580,gutter:18}:{}),
    ...(ordinarySubnet?{additionalWidths:[1066,1065]}:{}),
    rules:width=>({
      ...(ordinarySubnet?{':scope':{count:1,size:{width:width>=1066?1030:Math.min(575,width-36)}}}:{}),
      '.ipam-modal-head h2':{count:1,text:title,...(measured?{css:{fontSize:'20px',fontWeight:'700'}}:{})},
      '.ipam-modal-actions button[type="submit"]':{count:1,text:action,...(width<=700?{min:{height:44}}:{})},
      ['.ipam-modal-actions button[data-action="'+cancel+'"]']:{count:1,text:'Cancel',...(width<=700?{min:{height:44}}:{})},
      ...extra
    })
  });
  const subnetForm='form[data-form-action="subnet"]';
  const layout=layoutSuite({
    'ipam-add-subnet':fixture(subnetForm,'Add Subnet','Save Subnet','cancel-subnet-modal',{
      '#sub-name':field,'#sub-cidr':field,[select('#sub-purpose')]:field,
      [select('#sub-gateway-state')]:field,'#sub-kind':{count:0,present:1},
      '#sub-dhcp-from':{count:0,present:1},'#sub-dhcp-to':{count:0,present:1}
    },true,true),
    'ipam-subnet-custom-dhcp':fixture(subnetForm,'Add Subnet','Save Subnet','cancel-subnet-modal',{
      '#sub-name':{count:1},'#sub-gw':{count:1},'#sub-dhcp-from':{count:1},'#sub-dhcp-to':{count:1}
    }),
    'ipam-multiple-subnets':fixture('#subnet-batch-generator','Add Multiple Subnets','Preview Subnets','close-modal',{
      '#subnet-batch-start':field,[select('#subnet-batch-prefix')]:field,
      '#subnet-batch-count':field,[select('#subnet-batch-convention')]:field,
      [select('#subnet-batch-spacing')]:field
    },true)
  });
  const {page, context, address, python, tmp} = session;
  console.log('IPAM: Overview and native subnet controls');
  await page.evaluate(() => {switchTab('ipam');activeIpamTab='overview';renderContent();});
  const overviewStatus=page.locator('#ipam-overview-search-status');
  const cards=page.locator('#ipam-overview-list [data-ipam-network-group]');
  const count=await cards.count();
  assert.ok(count>0);
  assert.match(await overviewStatus.innerText(),new RegExp('^Showing '+count+' network '+(count===1?'card':'cards')+'\\.'));
  await page.locator('#ipam-overview-search').fill('no-matching-fictional-network-576');
  assert.equal(await overviewStatus.innerText(),'No matching IP Address Blocks or networks found.');
  await page.locator('#ipam-overview-search').fill('');
  assert.equal(await overviewStatus.innerText(),'Showing '+count+' matching network '+(count===1?'card.':'cards.'));
  await checkNativeIpam(session);
  console.log('IPAM: Create subnet and review pool');
  const measureSubnetOrder=async (edit=false)=>{
    const groups=[
      ['sub-name','sub-cidr','sub-purpose'],
      ['sub-gateway-state','sub-gw'],
      ['sub-vlan','sub-network-group','sub-parent']
    ];
    for(const width of [1440,390,320]) for(const theme of ['light','dark']){
      await page.setViewportSize({width,height:width===1440?950:844});
      await page.evaluate(value=>caffootSetTheme(value),theme);
      const {labels,description,services}=await page.evaluate(async groups=>{
        await document.fonts.ready;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        await Promise.allSettled(document.getAnimations()
          .filter(animation=>animation instanceof CSSTransition&&animation.playState==='running')
          .map(animation=>animation.finished));
        const box=selector=>{
          const element=document.querySelector(selector);
          if(!element?.getClientRects().length)return null;
          const {x,y,width,height}=element.getBoundingClientRect();
          return {x,y,width,height};
        };
        return {
          labels:groups.map(group=>group.map(id=>box('label[for="'+id+'"]'))),
          description:box('label[for="sub-desc"]'),
          services:box('#sub-network-services')
        };
      },groups);
      for(const [index,group] of groups.entries()){
        const boxes=labels[index];
        assert.ok(boxes.every(Boolean),group.join(', '));
        for(let index=1;index<boxes.length;index++){
          if(width===1440){
            assert.ok(Math.abs(boxes[index].y-boxes[0].y)<1,group.join(', ')+' share a desktop row');
            assert.ok(boxes[index].x>=boxes[index-1].x+boxes[index-1].width,group.join(', ')+' do not overlap');
          }else assert.ok(boxes[index].y>=boxes[index-1].y+boxes[index-1].height,group.join(', ')+' stack in reading order');
        }
      }
      assert.ok(description&&services&&services.y>=description.y+description.height,
        JSON.stringify({edit,width,theme,description,services}));
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      if(edit) assert.ok(await page.getByRole('button',{name:'Delete Subnet',exact:true}).isVisible());
      assert.ok(await page.getByRole('button',{name:'Save Subnet',exact:true}).isVisible());
    }
    await page.setViewportSize({width:1440,height:950});
    await page.evaluate(()=>caffootSetTheme('light'));
  };
  const before = await state(page);
  await page.evaluate(() => openSubnetModal());
  await page.locator('#sub-cidr').waitFor();
  await layout.measure(page,'ipam-add-subnet');
  await page.locator('#sub-cidr').fill('10.80.0.0/24');
  await page.locator('#sub-cidr').dispatchEvent('change');
  await page.locator('#sub-name').fill('Fictional LAN');
  await page.locator('#sub-purpose').selectOption('LAN');
  await page.locator('#sub-gateway-state').selectOption('configured');
  await page.locator('#sub-gw').fill('10.80.0.1');
  await page.locator('#sub-optional-details > summary').click();
  await page.locator('#sub-network-services > summary').click();
  await page.locator('#sub-dhcp-enabled').check();
  await page.locator('input[name="sub-dhcp-mode"][value="custom"]').check();
  await page.locator('#sub-dhcp-from').fill('10.80.0.100');
  await page.locator('#sub-dhcp-to').fill('10.80.0.200');
  assert.match(await page.locator('#sub-dhcp-hint').innerText(), /101/);
  await layout.measure(page,'ipam-subnet-custom-dhcp');
  await measureSubnetOrder();
  await page.locator('form[data-form-action="subnet"]').evaluate(form => form.requestSubmit());
  const saved = await persisted(page, inventory => inventory.subnets.some(item => item.name === 'Fictional LAN'), 'Subnet creation');
  const subnet = saved.subnets.find(item => item.name === 'Fictional LAN');
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  assert.deepEqual(subnet.dhcpPool, {mode:'custom',from:'10.80.0.100',to:'10.80.0.200'});
  await page.evaluate(id => {selectedSubnetId=id;activeIpamTab='addresses';ipViewRange='65-128';renderContent();}, subnet.id);
  assert.equal(await page.locator('#ipam-util .ipam-pool-count strong').innerText(), '101');
  await page.locator('#ipam-status-filter').selectOption('DHCP Pool');
  const poolCard = page.locator('.ipam-address-card.dhcp-pool[data-ip="10.80.0.100"]');
  await poolCard.waitFor();
  assert.match(await poolCard.innerText(), /DHCP Pool/);
  await poolCard.click();
  assert.ok(await page.locator('#ip-status').isEnabled());
  assert.ok(await page.locator('#ip-hostname').isEnabled());
  assert.deepEqual(await page.locator('#ip-status option').evaluateAll(es=>es.map(e=>e.value)),['Available','Assigned','DHCP Reservation']);
  assert.deepEqual((await state(page)).ipAllocations, before.ipAllocations);
  await page.evaluate(() => closeModal(true));
  await page.locator('#ipam-status-filter').selectOption('All');
  const poolPlan = await page.evaluate(id => planBulkSubnetAddressAssignment(appState.subnets.find(item => item.id === id),99,101,'Reserved','Spare',''), subnet.id);
  assert.deepEqual(poolPlan.blocked, ['10.80.0.100','10.80.0.101']);
  assert.equal(poolPlan.changes.length,1);
  const plan = await page.evaluate(id => planBulkSubnetAddressAssignment(appState.subnets.find(item => item.id === id), 1, 3, 'Reserved', 'Spare', 'Keep note'), subnet.id);
  assert.deepEqual(plan.blocked, ['10.80.0.1']);
  assert.equal(plan.changes.length, 2);
  assert.deepEqual((await state(page)).ipAllocations, before.ipAllocations);
  await page.evaluate(id => openBulkIpModal(id), subnet.id);
  // Review the zero- and one-change captions without committing either preview.
  for (const [start,end,caption,disabled] of [
    ['10.80.0.1','10.80.0.1','Apply 0 Changes',true],
    ['10.80.0.2','10.80.0.2','Apply 1 Change',false]
  ]) {
    await page.locator('#bulk-start').fill(start);
    await page.locator('#bulk-end').fill(end);
    await page.locator('#bulk-status').selectOption('Reserved');
    await page.locator('form[data-form-action="bulk-ip"]').evaluate(form => form.requestSubmit());
    const apply=page.locator('[data-action="apply-bulk-ip-assignment"]');
    await apply.waitFor();
    assert.equal(await apply.innerText(),caption);
    assert.equal(await apply.isDisabled(),disabled);
    assert.deepEqual((await state(page)).ipAllocations, before.ipAllocations);
    await page.locator('.ipam-modal-actions').getByRole('button',{name:'Back To Editing',exact:true}).click();
  }
  await page.locator('#bulk-start').fill('10.80.0.2');
  await page.locator('#bulk-end').fill('10.80.0.3');
  await page.locator('#bulk-status').selectOption('Reserved');
  await page.locator('form[data-form-action="bulk-ip"]').evaluate(form => form.requestSubmit());
  await page.locator('[data-action="apply-bulk-ip-assignment"]').waitFor();
  assert.equal(await page.locator('[data-action="apply-bulk-ip-assignment"]').innerText(),'Apply 2 Changes');
  assert.deepEqual((await state(page)).ipAllocations, before.ipAllocations);
  await page.locator('[data-action="apply-bulk-ip-assignment"]').click();
  await persisted(page, inventory => inventory.ipAllocations['10.80.0.3']?.status === 'Reserved', 'Reviewed reservation');
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.equal((await state(page)).ipAllocations['10.80.0.2'].status, 'Reserved');
  console.log('IPAM: Check saved allocations and palettes');
  await checkAllocationColours(page, subnet.id);
  await page.evaluate(id => {switchTab('ipam'); openSubnetModal(id);}, subnet.id);
  await measureSubnetOrder(true);
  await page.locator('#sub-name').fill('Unsaved subnet name');
  await page.locator('[data-action="delete-subnet"]').click();
  assert.equal(await page.locator('[data-action="confirm-delete-subnet"]').count(), 0);
  assert.match(await page.locator('#modal-content').innerText(), /10\.80\.0\.2/);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#sub-name').inputValue(), 'Unsaved subnet name');
  assert.equal((await state(page)).subnets.find(item => item.id === subnet.id).name, 'Fictional LAN');
  await page.evaluate(() => closeModal(true));
  console.log('IPAM: Individual address editing and gateway protection');
  // Individual address editing keeps the notes and protects the gateway.
  await page.evaluate(() => openIpModal('10.80.0.2'));
  await page.locator('#ip-notes').fill('Fictional address note');
  await page.locator('form[data-form-action="ip"]').evaluate(form => form.requestSubmit());
  await persisted(page, value => value.ipAllocations['10.80.0.2']?.notes === 'Fictional address note', 'Address notes');
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  const beforeGateway = await state(page);
  await page.evaluate(() => openIpModal('10.80.0.1'));
  // The closed modal retains its previous form; the gateway must not reopen it.
  assert.ok(await page.locator('#modal-container').isHidden());
  assert.equal(await page.locator('#toast-message').textContent(), 'Gateway 10.80.0.1 is protected. Edit the network device instead.');
  assert.deepEqual((await state(page)).ipAllocations, beforeGateway.ipAllocations);
  console.log('IPAM: DHCP pool changes and review invalidation');
  await page.evaluate(id => openSubnetModal(id), subnet.id);
  assert.ok(await page.locator('#sub-dhcp-enabled').isChecked());
  assert.equal(await page.locator('#sub-dhcp-from').inputValue(), '10.80.0.100');
  await page.locator('input[name="sub-dhcp-mode"][value="all"]').check();
  await page.locator('form[data-form-action="subnet"]').evaluate(form => form.requestSubmit());
  await page.locator('#dhcp-pool-review').waitFor();
  assert.ok((await page.locator('#dhcp-pool-review select').evaluateAll(es=>es.map(e=>e.value))).every(v=>v===''));
  assert.deepEqual((await state(page)).subnets, beforeGateway.subnets);
  await page.locator('#sub-dhcp-enabled').uncheck();
  assert.equal(await page.locator('#dhcp-pool-review').count(), 0);
  assert.deepEqual((await state(page)).subnets, beforeGateway.subnets);
  await page.locator('#sub-dhcp-enabled').check();
  await page.locator('form[data-form-action="subnet"]').evaluate(form => form.requestSubmit());
  await page.locator('#dhcp-pool-review').waitFor();
  assert.ok((await page.locator('#dhcp-pool-review select').evaluateAll(es=>es.map(e=>e.value))).every(v=>v===''));
  await page.locator('#sub-dhcp-enabled').uncheck();
  assert.equal(await page.locator('#dhcp-pool-review').count(), 0);
  await page.locator('form[data-form-action="subnet"]').evaluate(form => form.requestSubmit());
  const poolRemoved = await persisted(page, value => value.subnets.some(item => item.id === subnet.id && !item.dhcpPool), 'Remove DHCP pool');
  assert.deepEqual(poolRemoved.ipAllocations, beforeGateway.ipAllocations);
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  console.log('IPAM: Multiple-subnet preview and save');
  // Multiple-subnet preview creates neither networks nor VLANs until all rows are valid.
  const beforeBatch = await state(page);
  await page.evaluate(() => openMultipleSubnets());
  await page.locator('#subnet-batch-generator').waitFor();
  await layout.measure(page,'ipam-multiple-subnets');
  await page.locator('#subnet-batch-start').fill('10.81.0.0');
  await page.locator('#subnet-batch-count').fill('2');
  await page.locator('#subnet-batch-convention').selectOption('First usable IP');
  await page.locator('#subnet-batch-generator').evaluate(form => form.requestSubmit());
  const rows = page.locator('#subnet-batch-preview [data-subnet-row]');
  await rows.last().waitFor();
  assert.equal(await rows.count(), 2);
  assert.deepEqual(await rows.locator('[data-subnet-field="gatewayState"]').evaluateAll(inputs => inputs.map(input => input.value)), ['', '']);
  await page.locator('#subnet-batch-preview').evaluate(form => form.requestSubmit());
  assert.deepEqual(await state(page), beforeBatch);
  for (let index = 0; index < 2; index++) {
    await rows.nth(index).locator('[data-subnet-field="name"]').fill('Fictional Batch ' + index);
    await rows.nth(index).locator('[data-subnet-field="purpose"]').selectOption('LAN');
    await rows.nth(index).locator('[data-subnet-field="gatewayState"]').selectOption('configured');
  }
  assert.deepEqual(await rows.locator('[data-subnet-field="gateway"]').evaluateAll(inputs => inputs.map(input => input.value)), ['10.81.0.1', '10.81.1.1']);
  await rows.first().locator('[data-subnet-field="vlan"]').fill('81');
  await page.locator('#subnet-batch-preview').evaluate(form => form.requestSubmit());
  const batch = await persisted(page, value => value.subnets.some(item => item.cidr === '10.81.1.0/24'), 'Subnet batch');
  assert.deepEqual(['10.81.0.0/24', '10.81.1.0/24'].map(cidr => batch.subnets.find(item => item.cidr === cidr)?.gateway), ['10.81.0.1', '10.81.1.1']);
  assert.ok(batch.vlans.some(item => item.vlanId === 81 && item.name === 'Fictional Batch 0'));
  const vlan = batch.vlans.find(item => item.vlanId === 81);
  await page.evaluate(id => deleteVlan(id), vlan.id);
  assert.ok((await state(page)).vlans.some(item => item.id === vlan.id));

  console.log('IPAM: Subnet deletion review and stale changes');
  // A cancellable, empty subnet exercises the real deletion review without altering other records.
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  const emptySubnet = batch.subnets.find(item => item.cidr === '10.81.1.0/24');
  await page.evaluate(id => openSubnetModal(id), emptySubnet.id);
  const deleteButton = page.locator('[data-action="delete-subnet"]');
  const confirmation = page.locator('[data-action="confirm-delete-subnet"]');
  await page.locator('#sub-name').fill('Unsaved batch name');
  await deleteButton.click();
  await confirmation.waitFor();
  await page.getByRole('button', {name: 'Cancel', exact: true}).click();
  assert.equal(await page.locator('#sub-name').inputValue(), 'Unsaved batch name');
  assert.deepEqual((await state(page)).subnets, batch.subnets);

  await deleteButton.click();
  await confirmation.waitFor();
  await page.evaluate(id => {appState.subnets.find(item => item.id === id).name = 'Changed since preview';}, emptySubnet.id);
  await confirmation.click();
  assert.ok(await confirmation.isVisible());
  assert.ok(await confirmation.isDisabled());
  assert.match(await page.locator('#toast-message').textContent(), /changed after preview/);
  assert.deepEqual((await state(page)).subnets, batch.subnets);
  await page.evaluate(id => {appState.subnets.find(item => item.id === id).name = 'Fictional Batch 1';}, emptySubnet.id);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#sub-name').inputValue(), 'Unsaved batch name');

  console.log('IPAM: Concurrent subnet save and deletion rejection');
  // Save through the API while the editor still has its original review.
  const proof = await (await context.request.get(address + '/api/session')).json();
  const newerSubnet = {...emptySubnet, description: 'Saved in another editor'};
  const updated = await context.request.post(address + '/api/ipam/subnets/save', {
    headers: {Origin: address, 'X-CSRF-Token': proof.csrf_token},
    data: {changes: [{collection: 'subnets', id: emptySubnet.id, record: newerSubnet, expected: emptySubnet}],
      expectedVlans: []}
  });
  assert.equal(updated.status(), 200, await updated.text());
  await page.locator('form[data-form-action="subnet"]').evaluate(form => form.requestSubmit());
  await page.locator('#modal-content [data-form-error]').filter({hasText: /records changed/}).waitFor();
  assert.equal(await page.locator('#sub-name').inputValue(), 'Unsaved batch name');
  assert.deepEqual((await state(page)).subnets.find(item => item.id === emptySubnet.id), newerSubnet);

  await deleteButton.click();
  // Wait for this specific server rejection and completed review refresh,
  // not the earlier stale-save message. Escape is deliberately ignored during saving.
  const deletionRejected=page.waitForResponse(response=>response.url()===address+'/api/ipam/subnets/delete'&&response.request().method()==='POST');
  await confirmation.click();
  assert.equal((await deletionRejected).status(),409);
  await page.waitForFunction(()=>subnetDeletionReview&&!subnetDeletionReview.saving&&
    document.querySelector('#toast-message').textContent.includes('Please review the subnet again.'));
  assert.match(await page.locator('#toast-message').textContent(),/records changed/);
  assert.ok(await confirmation.isVisible());
  assert.ok(await confirmation.isDisabled());
  assert.deepEqual((await state(page)).subnets.find(item => item.id === emptySubnet.id), newerSubnet);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#sub-name').inputValue(), 'Unsaved batch name');

  await deleteButton.click();
  await confirmation.click();
  await persisted(page, inventory => !inventory.subnets.some(item => item.id === emptySubnet.id), 'Subnet deletion');
  await page.locator('#modal-container').waitFor({state: 'hidden'});

  console.log('IPAM: Deleting a subnet retains its VLAN');
  const vlanSubnet = batch.subnets.find(item => item.cidr === '10.81.0.0/24');
  await page.evaluate(id => openSubnetModal(id), vlanSubnet.id);
  await deleteButton.click();
  await page.getByText('Deleting the subnet does not delete its VLAN.', {exact: true}).waitFor();
  await confirmation.click();
  const afterVlanSubnetDeletion = await persisted(
    page, inventory => !inventory.subnets.some(item => item.id === vlanSubnet.id), 'Subnet deletion retaining VLAN');
  assert.deepEqual(afterVlanSubnetDeletion.vlans.find(item => item.id === vlan.id), vlan);
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.deepEqual((await state(page)).vlans.find(item => item.id === vlan.id), vlan);

  console.log('IPAM: Subnets share a scoped VLAN without modifying its record');
  await page.evaluate(() => {switchTab('ipam'); openMultipleSubnets();});
  await page.locator('#subnet-batch-start').fill('10.82.0.0');
  await page.locator('#subnet-batch-count').fill('3');
  await page.locator('#subnet-batch-generator').evaluate(form => form.requestSubmit());
  const sharedRows = page.locator('#subnet-batch-preview [data-subnet-row]');
  await sharedRows.last().waitFor();
  assert.equal(await sharedRows.count(), 3);
  for (let index = 0; index < 3; index++) {
    const row = sharedRows.nth(index);
    await row.locator('[data-subnet-field="name"]').fill('Fictional Shared ' + index);
    await row.locator('[data-subnet-field="purpose"]').selectOption('LAN');
    await row.locator('[data-subnet-field="gatewayState"]').selectOption('none');
    await row.locator('[data-subnet-field="vlan"]').fill(index === 2 ? '81' : '82');
  }
  await page.locator('#subnet-batch-preview').evaluate(form => form.requestSubmit());
  const sharedBatch = await persisted(page, inventory =>
    inventory.subnets.filter(item => item.vlan === 82 && !item.parentId).length === 2, 'Shared VLAN bulk save');
  assert.deepEqual(sharedBatch.vlans.find(item => item.id === vlan.id), vlan);
  assert.equal(sharedBatch.subnets.find(item => item.cidr === '10.82.2.0/24').vlan, 81);
  const sharedVlans = sharedBatch.vlans.filter(item => item.vlanId === 82 && !item.parentId);
  assert.equal(sharedVlans.length, 1);
  assert.equal(sharedVlans[0].parentId, null);
  assert.equal(sharedVlans[0].name, 'Fictional Shared 0');
  await page.locator('#modal-container').waitFor({state: 'hidden'});

  await page.evaluate(() => openSubnetModal());
  await page.locator('#sub-name').fill('Fictional Individual Shared Subnet');
  await page.locator('#sub-cidr').fill('10.83.0.0/24');
  await page.locator('#sub-purpose').selectOption('LAN');
  await page.locator('#sub-gateway-state').selectOption('none');
  await page.locator('#sub-optional-details > summary').click();
  await page.locator('#sub-vlan').fill('82');
  await page.locator('#sub-desc').fill('The subnet description is independent.');
  await page.locator('form[data-form-action="subnet"]').evaluate(form => form.requestSubmit());
  const joined = await persisted(page, inventory =>
    inventory.subnets.filter(item => item.vlan === 82 && !item.parentId).length === 3, 'Shared VLAN individual save');
  assert.deepEqual(joined.vlans.filter(item => item.vlanId === 82 && !item.parentId), sharedVlans);
  const individual = joined.subnets.find(item => item.cidr === '10.83.0.0/24');
  await page.locator('#modal-container').waitFor({state: 'hidden'});

  for (const item of joined.subnets.filter(item => item.vlan === 82 && !item.parentId)) {
    await page.evaluate(id => openSubnetModal(id), item.id);
    if (!await page.locator('#sub-vlan').isVisible()) await page.locator('#sub-optional-details > summary').click();
    await page.locator('#sub-vlan').fill('81');
    await page.locator('form[data-form-action="subnet"]').evaluate(form => form.requestSubmit());
    await persisted(page, inventory =>
      inventory.subnets.find(subnet => subnet.id === item.id)?.vlan === 81, 'Reassign VLAN without deleting the old record');
    await page.locator('#modal-container').waitFor({state: 'hidden'});
  }
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  const reloaded = await state(page);
  assert.equal(reloaded.subnets.find(item => item.id === individual.id).description, 'The subnet description is independent.');
  assert.equal(reloaded.subnets.filter(item => item.vlan === 81 && !item.parentId).length, 4);
  assert.equal(reloaded.subnets.some(item => item.vlan === 82), false);
  assert.deepEqual(reloaded.vlans.find(item => item.id === vlan.id), vlan);
  assert.deepEqual(reloaded.vlans.filter(item => item.vlanId === 82 && !item.parentId), sharedVlans);
  const liveVlanWarnings = await page.evaluate(() => validateApplicationState().filter(issue => /duplicate VLAN/.test(issue)));
  assert.deepEqual(liveVlanWarnings, []);
  const legacyVlanWarnings = await page.evaluate(() =>
    validateApplicationState(undefined, {legacyImport: true}).filter(issue => /duplicate VLAN/.test(issue)));
  assert.equal(legacyVlanWarnings.length, 3);
  const missingCatalogueWarnings = await page.evaluate(id => {
    const savedVlans = appState.vlans;
    try {
      appState.vlans = savedVlans.filter(item => item.id !== id);
      return validateApplicationState().filter(issue => /duplicate VLAN/.test(issue));
    } finally {
      appState.vlans = savedVlans;
    }
  }, vlan.id);
  assert.equal(missingCatalogueWarnings.length, 3);
  assert.equal(await page.evaluate(id => previewLegacyVlanOwnershipInApp().some(item => item.id === id), sharedVlans[0].id), false);

  console.log('IPAM: Historical allocation display');
  // A malformed value already in the database stays readable and keeps its notes.
  python(`
import json, sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("INSERT INTO inventory_ip_allocations VALUES (?,?)",
               ('10.80.0.4', json.dumps({'status': 'Historic label', 'notes': 'Keep this note'})))
`, [path.join(tmp, 'inventory.sqlite3')]);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(id => {switchTab('ipam'); selectedSubnetId = id; activeIpamTab = 'addresses'; renderContent();}, subnet.id);
  const legacyCard = page.locator('.ipam-address-card[data-ip="10.80.0.4"]');
  await legacyCard.waitFor();
  assert.match(await legacyCard.innerText(), /Unknown/);
  assert.equal(await legacyCard.getAttribute('class'), 'ipam-address-card ');
  assert.equal((await state(page)).ipAllocations['10.80.0.4'].notes, 'Keep this note');
  layout.finish();
  console.log('IPAM: all subnet and address checks passed.');
}

module.exports.runNative = () => run(checkNativeIpam);
if (require.main === module) run(checkIpam).catch(error => {console.error(error); process.exitCode = 1;});
