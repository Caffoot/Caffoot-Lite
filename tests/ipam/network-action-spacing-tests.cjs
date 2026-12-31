// Measure the Hardware and Networking actions in their approved panels.
const assert=require('node:assert/strict');
const {run,persisted,state,resumeInterfaces}=require('../fixtures/browser-session.cjs');
const {layoutSuite}=require('../fixtures/ui-layout.cjs');

async function checkNetworkActionSpacing({page}){
  const hardware=page.locator('#device-form-panel-hardware');
  const networking=page.locator('#device-form-panel-networking');
  const identity=hardware.locator('#device-interface-hardware');
  const panel=networking.locator('#device-interface-editor');
  const direct=networking.locator('#device-address-editor');
  const interfaces='[data-network-interface]';
  const addresses='[data-network-address]';
  const action=(root,name)=>root.getByRole('button',{name,exact:true});
  const tab=name=>page.locator('#modal-content .device-editor-dialog').getByRole('tab',{name,exact:true}).click();
  const openConfiguration=async()=>{
    const details=panel.locator('..');
    if(!await details.evaluate(node=>node.open)) await details.locator('summary').click();
  };
  const rowStyle={padding:'14px',marginTop:'14px',marginBottom:'14px',borderTopWidth:'1px',borderRadius:'12px'};
  const fieldRules=selector=>({
    [selector+' .device-review-field']:{fieldGap:6},
    [selector+' .device-review-field > span']:{css:{fontSize:'12px',fontWeight:'750'},readable:true},
    [selector+' .device-review-field :is(input,select)']:{size:{height:42}}
  });
  const footer=width=>({'.device-review-footer [type="submit"]':{min:{height:width<=700?44:38},reachable:true}});
  const gridGap=width=>({selector:':scope > label',column:width<=1100?12:16,row:width<=1100?12:16});
  const fixture=(required,role,rules)=>({
    root:'.device-editor-dialog',required,role,source:'interface/application.js',cap:1320,rules
  });
  const hardwareRow='#device-interface-hardware '+interfaces;
  const networkingRow='#device-interface-editor '+interfaces;
  const directRow='#device-address-editor '+addresses;
  const hardwareState=count=>fixture('#device-interface-hardware','Devices Hardware interface actions',width=>({
    [hardwareRow]:{count,css:rowStyle},
    [hardwareRow+' > .device-review-form-grid']:{count:count*2,siblings:gridGap(width)},
    ...(count?fieldRules(hardwareRow):{}),
    [hardwareRow+' > .device-interface-port-fields > button']:{count,size:{height:42},reachable:true,text:'Remove Interface'},
    '#device-interface-hardware > button':{count:1,size:{height:42},reachable:true,text:'Add Network Interface'},
    ...footer(width)
  }));
  const addressState=count=>fixture('#device-interface-editor','Devices Networking address actions',width=>({
    [networkingRow]:{count:2,css:rowStyle},
    [networkingRow+' > .device-network-actions']:{count:2,
      css:{columnGap:'10px',rowGap:'12px',marginTop:'12px',flexWrap:'wrap'},
      siblings:{selector:':scope > button',count:1,column:10,row:12}},
    [networkingRow+' > .device-network-actions > button']:{count:2,size:{height:42},reachable:true,text:'Add IP Address'},
    [networkingRow+' '+addresses]:{count:0},
    [directRow]:{count,css:rowStyle},
    [directRow+' > button']:{count,size:{height:42},reachable:true,text:'Remove Address'},
    ...(count?{
      [directRow+' > .device-review-form-grid']:{siblings:gridGap(width)},
      ...fieldRules(directRow)
    }:{}),
    ...footer(width)
  }));
  const layout=layoutSuite({
    'hardware-start':hardwareState(0),empty:hardwareState(1),repeated:hardwareState(2),remaining:hardwareState(1),
    'addresses-start':addressState(1),populated:addressState(3),assigned:addressState(3),removed:addressState(1),
    direct:fixture('#device-address-editor .device-network-actions','Devices Networking direct address and WAN actions',()=>({
      '#device-address-editor .device-network-actions':{
        count:1,css:{columnGap:'10px',rowGap:'12px',marginTop:'12px',flexWrap:'wrap'},
        siblings:{selector:':scope > button',count:2,column:10,row:12}
      },
      '#device-address-editor .device-network-actions > button':{count:2,size:{height:42},reachable:true}
    })),
    'direct-populated':fixture(directRow,'Devices Networking direct address fields',width=>({
      [directRow]:{count:1,css:rowStyle},
      [directRow+' > .device-review-form-grid']:{siblings:gridGap(width)},
      ...fieldRules(directRow),
      [directRow+' > button']:{count:1,size:{height:42},reachable:true,text:'Remove Address'}
    })),
    ...Object.fromEntries(['port-group','wan'].map(kind=>{
      const row=(kind==='port-group'?'#device-port-groups':'#device-interface-editor')+' [data-network-'+kind+']';
      return [kind,fixture(row,'Devices editor '+kind+' rows',width=>({
        ...(kind==='port-group'?{
          '#device-port-groups':{count:1,css:{marginTop:width<=700?'12px':'16px'}},
          '#details-section #device-detail-fields-panel > .device-numbered-ports[hidden]':{present:1,count:0},
          '#device-form-panel-hardware #details-section:has(+ #device-port-groups)':{count:1,next:'#device-port-groups',gap:width<=700?12:16}
        }:{}),
        [row]:{count:2,css:rowStyle},
        [row+' > .device-review-form-grid']:{siblings:gridGap(width),...(kind==='wan'?{next:':scope > :is(p,button)',gap:12}:{})},
        ...(kind==='wan'?{[row+' > p']:{count:1,next:':scope > button',gap:12}}:{}),
        ...fieldRules(row),
        [row+(kind==='port-group'?' > .device-port-group-fields > button':' > button')]:{count:2,size:{height:42},reachable:true}
      }))];
    }))
  });
  const focused=async control=>assert.equal(await control.evaluate(node=>document.activeElement===node),true);
  const hardwareActions=async count=>{
    assert.equal(await identity.locator(interfaces).count(),count);
    assert.equal(await action(identity,'Add Network Interface').count(),1);
    assert.equal(await action(identity,'Remove Interface').count(),count);
    assert.equal(await hardware.locator('[data-network-edit="add-address"],[data-network-edit="remove-address"],[data-network-edit="add-direct-address"],[data-network-edit="open-wan"],[data-network-edit="add-wan"],'+addresses).count(),0);
  };
  const createSubnet=action(networking,'Create Subnet In IPAM');
  const networkingActions=async count=>{
    assert.equal(await createSubnet.count(),1);
    assert.ok(await createSubnet.isEnabled());
    assert.equal(await panel.locator(interfaces).count(),count);
    assert.equal(await action(panel,'Add IP Address').count(),count);
    assert.equal(await action(direct,'Add IP Address').count(),1);
    assert.equal(await networking.locator('[data-network-edit="enable"],[data-network-edit="add-interface"],[data-network-edit="remove-interface"],[data-network-edit="add-port-group"],[data-field="name"],[data-field="mac"]').count(),0);
  };

  await page.evaluate(()=>openDeviceModal('visual-device-0'));
  await tab('Hardware');
  assert.ok(await hardware.getByRole('heading',{name:'Named Interfaces (Optional)'}).isVisible());
  await hardwareActions(0);await layout.measure(page,'hardware-start');
  await action(identity,'Add Network Interface').click();
  await focused(identity.getByLabel('Interface Name',{exact:true}));
  await hardwareActions(1);await layout.measure(page,'empty');
  await identity.getByLabel('Interface Name',{exact:true}).fill('Fictional First Interface');
  await action(identity,'Add Network Interface').click();
  const second=identity.locator(interfaces).nth(1);
  await second.getByLabel('Interface Name',{exact:true}).fill('Fictional Second Interface');
  await hardwareActions(2);await layout.measure(page,'repeated');
  const secondId=await second.getAttribute('data-network-interface');

  await tab('Networking');await openConfiguration();
  await networkingActions(2);await layout.measure(page,'addresses-start');
  const secondNetwork=panel.getByRole('group',{name:'Fictional Second Interface',exact:true});
  await action(secondNetwork,'Add IP Address').click();
  await action(secondNetwork,'Add IP Address').click();
  const repeatable=direct.locator(addresses);
  assert.equal(await repeatable.count(),3);
  await layout.measure(page,'populated');
  assert.ok(await createSubnet.isVisible());
  const draftRows=await networking.locator(addresses).evaluateAll(rows=>rows.map(row=>[row.dataset.networkAddress,row.querySelector('[data-field=address]').value]));
  await createSubnet.click();
  await page.getByRole('heading',{name:'Add Subnet',exact:true}).waitFor();
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await networking.waitFor();
  assert.ok(await createSubnet.isVisible());
  assert.deepEqual(await networking.locator(addresses).evaluateAll(rows=>rows.map(row=>[row.dataset.networkAddress,row.querySelector('[data-field=address]').value])),draftRows);
  const moved=repeatable.nth(1);
  await moved.locator('[data-field="mode"]').selectOption('managed');
  await moved.locator('[data-field="subnetId"]').selectOption('net-0');
  await moved.getByLabel('IP Address',{exact:true}).fill('10.0.10.77');
  const movedId=await moved.getAttribute('data-network-address');
  await moved.locator('[data-field="assignedInterface"]').selectOption({label:'Fictional First Interface'});
  const movedAddress=direct.locator('[data-network-address="'+movedId+'"]');
  await focused(movedAddress.locator('[data-field="assignedInterface"]'));
  assert.equal(await movedAddress.getByLabel('IP Address',{exact:true}).inputValue(),'10.0.10.77');
  assert.equal(await panel.locator(addresses).count(),0);
  assert.deepEqual(await repeatable.evaluateAll(rows=>rows.map(row=>row.dataset.networkAddress)),draftRows.map(([id])=>id));
  await layout.measure(page,'assigned');
  await action(movedAddress,'Remove Address').click();
  await action(repeatable.last(),'Remove Address').click();
  await networkingActions(2);await layout.measure(page,'removed');

  await tab('Hardware');
  await action(identity.locator('[data-network-interface="'+secondId+'"]'),'Remove Interface').click();
  await hardwareActions(1);await layout.measure(page,'remaining');
  await tab('Networking');await networkingActions(1);
  assert.equal(await panel.getByRole('group',{name:'Fictional First Interface',exact:true}).count(),1);
  assert.equal(await panel.getByRole('group',{name:'Fictional Second Interface',exact:true}).count(),0);

  await page.evaluate(()=>{closeModal(true);openDeviceModal();});
  await page.locator('#dev-type').selectOption('Router');
  await tab('Networking');
  await networkingActions(0);
  assert.deepEqual(await direct.getByRole('button').allTextContents(),['Add IP Address','Add WAN Connection']);
  await layout.measure(page,'direct');
  await action(direct,'Add IP Address').click();
  await focused(direct.locator(addresses).locator('[data-field="subnetId"]'));
  await layout.measure(page,'direct-populated');
  assert.ok(await createSubnet.isVisible());

  await page.evaluate(()=>{closeModal(true);openDeviceModal();});
  await page.locator('#dev-type').selectOption('Router');
  await tab('Hardware');
  assert.equal(await action(identity,'Add Network Interface').count(),0);
  await resumeInterfaces(page,['Fictional Uplink']);
  await tab('Hardware');
  assert.equal(await identity.getByLabel('Interface Name',{exact:true}).inputValue(),'Fictional Uplink');
  const groups=hardware.locator('#device-port-groups');
  for(let index=0;index<2;index++){
    await action(groups,'Add Port Group').click();
    const port=groups.locator('[data-network-port-group]').nth(index);
    await port.locator('[data-field="portType"]').fill('RJ45');
    await port.locator('[data-field="count"]').fill('8');
  }
  assert.equal(await action(groups,'Remove Port Group').count(),2);
  await layout.measure(page,'port-group');
  await tab('Networking');
  await action(direct,'Add WAN Connection').click();
  const wans=panel.locator('[data-network-wan]');
  await focused(wans.first().locator('[data-field="interfaceId"]'));
  await action(panel,'Add WAN Connection').click();
  for(let index=0;index<2;index++){
    const wan=wans.nth(index);
    await wan.locator('[data-field="provider"]').fill('Fictional ISP '+index);
    const link=wan.locator('[data-field="interfaceId"]');
    await link.selectOption({label:'Fictional Uplink'});
    if(index===1){
      const confirm=page.getByRole('dialog',{name:'Share Interface',exact:true});
      await confirm.getByRole('button',{name:'Cancel',exact:true}).click();
      assert.equal(await link.inputValue(),'');
      await link.selectOption({label:'Fictional Uplink'});
      await confirm.getByRole('button',{name:'Share Interface',exact:true}).click();
      assert.equal(await link.inputValue(),await wans.first().locator('[data-field="interfaceId"]').inputValue());
    }
  }
  assert.equal(await action(panel,'Remove WAN Connection').count(),2);
  await layout.measure(page,'wan');
  await action(wans.last(),'Remove WAN Connection').click();
  assert.equal(await wans.count(),1);
  assert.equal(await wans.first().locator('[data-field="provider"]').inputValue(),'Fictional ISP 0');
  layout.finish();

  await page.evaluate(()=>{closeModal(true);activeDeviceDetailsTab='inventory';switchTab('devices');});await page.locator('#inventory-view-selector').waitFor();
  assert.equal(await page.locator('#device-sort option[value="ip-asc"]').innerText(),'IP Address ↑');
  assert.equal(await page.locator('#device-sort option[value="ip-desc"]').innerText(),'IP Address ↓');
  await page.evaluate(()=>openDeviceDetailView('visual-device-2'));await page.getByRole('heading',{name:'At A Glance',exact:true}).waitFor();
  await page.evaluate(()=>{closeModal(true);openSubnetModal();});
  assert.equal(await page.locator('#sub-purpose option[value=""]').innerText(),'Select A Purpose...');
  await page.evaluate(()=>{closeModal(true);openSubnetModal('net-0');});
  const unmappedPurpose=page.locator('#sub-purpose');
  assert.equal(await unmappedPurpose.inputValue(),'');
  assert.equal(await unmappedPurpose.locator('option[value=""]').innerText(),'Not Assigned (Previously Recorded)');
  console.log('Network action grouping, sibling and field gaps, alignment, padding and reachability passed at 1440/390/320 in Light and Dark.');
}
async function checkAddressPresentationParity({page}){
  const id='visual-device-2';
  const form=page.locator('#device-editor-form');
  const tab=name=>page.getByRole('tab',{name,exact:true}).click();
  const open=async()=>{
    await page.evaluate(id=>{switchTab('devices');openDeviceModal(id);},id);
    await tab('Networking');
  };
  const direct=page.locator('#device-address-editor');
  const simple=page.locator('#device-simple-networking > fieldset');
  const inputs=row=>row.locator('.device-address-entry').evaluate(el=>[...el.querySelectorAll('label')].map(label=>
    label.querySelector(':scope > span')?.textContent||label.textContent.trim()));
  const choices=field=>field.locator('option').allTextContents();
  const button=page.getByRole('button',{name:'Create Subnet In IPAM',exact:true});

  await open();
  await tab('Notes');
  await form.locator('#dev-notes').fill('Fictional unchanged simple address');
  await page.getByRole('button',{name:'Save Device',exact:true}).click();
  await persisted(page,s=>s.devices.some(device=>device.id===id&&device.notes==='Fictional unchanged simple address'),'Simple Device save');
  await page.locator('#modal-container').waitFor({state:'hidden'});
  const original=await state(page);
  assert.ok(!original.batch1.devices[id]?.networkInterfaces,'An ordinary save must not convert simple storage');

  for(const reservation of ['reserved','dhcp']){
    await open();
    await simple.locator('#dev-block').selectOption('__unassigned__');
    await simple.locator('#dev-subnet').selectOption('net-0');
    await simple.locator('#dev-reservation').selectOption(reservation);
    await simple.locator('#dev-ip').fill('10.0.10.75');
    const labels=await inputs(simple);
    const reservations=await choices(simple.locator('#dev-reservation'));
    assert.deepEqual(labels,['Available IPs','IP Address','Reservation']);
    assert.deepEqual(reservations,['None','Reserved','DHCP Reservation']);
    const entry=[...await simple.locator('.device-address-entry :is(input,select:not(.caffoot-search-native),.caffoot-search-trigger)').evaluateAll(fields=>fields.map(field=>{
      const {top,height}=field.getBoundingClientRect();
      return {top,height};
    }))];
    assert.equal(entry.length,3);
    assert.ok(entry.every(field=>Math.abs(field.top-entry[0].top)<=1 && field.height===entry[0].height),
      'The simple address entry row keeps the same aligned control heights');
    assert.ok(await simple.getByRole('radio',{name:'Primary IP',exact:true}).isChecked());
    assert.ok(await simple.locator('#dev-dhcp-reservation').isHidden());
    await direct.getByRole('button',{name:'Add IP Address',exact:true}).click();
    const rows=direct.locator('[data-network-address]');
    assert.equal(await rows.count(),2);
    const first=rows.first(), second=rows.last();
    assert.ok(await second.locator('[data-field="subnetId"]:focus').count());
    assert.deepEqual(await inputs(first),labels);
    assert.deepEqual(await choices(first.locator('[data-field="reservation"]')),reservations);
    assert.equal(await first.locator('[data-field="blockFilter"]').inputValue(),'__unassigned__');
    assert.equal(await first.locator('[data-field="subnetId"]').inputValue(),'net-0');
    assert.equal(await first.locator('[data-field="address"]').inputValue(),'10.0.10.75');
    assert.equal(await first.locator('[data-field="reservation"]').inputValue(),reservation);
    assert.ok(await first.getByRole('radio',{name:'Primary IP',exact:true}).isChecked());
    assert.equal(await second.getByRole('radio',{name:'Primary IP',exact:true}).isChecked(),false);
    const ids=await rows.evaluateAll(list=>list.map(row=>row.dataset.networkAddress));
    assert.equal(await button.count(),1);
    assert.equal(await second.getByRole('button',{name:'Create Subnet In IPAM',exact:true}).count(),1);
    await button.click();
    await page.getByRole('heading',{name:'Add Subnet',exact:true}).waitFor();
    if(reservation==='reserved'){
      await page.getByRole('button',{name:'Cancel',exact:true}).click();
    }else{
      await page.locator('#sub-name').fill('Fictional later address context');
      await page.locator('#sub-cidr').fill('192.0.2.0/24');
      await page.locator('#sub-purpose').selectOption('LAN');
      await page.locator('#sub-gateway-state').selectOption('none');
      await page.getByRole('button',{name:'Save Subnet',exact:true}).click();
      await persisted(page,s=>s.subnets.some(subnet=>subnet.name==='Fictional later address context'),'New subnet from later address');
    }
    await first.waitFor();
    assert.deepEqual(await rows.evaluateAll(list=>list.map(row=>row.dataset.networkAddress)),ids);
    assert.equal(await first.locator('[data-field="subnetId"]').inputValue(),'net-0');
    assert.equal(await first.locator('[data-field="address"]').inputValue(),'10.0.10.75');
    assert.equal(await first.locator('[data-field="reservation"]').inputValue(),reservation);
    assert.ok(await first.getByRole('radio',{name:'Primary IP',exact:true}).isChecked());
    const inventory=await state(page);
    const created=inventory.subnets.find(subnet=>subnet.name==='Fictional later address context');
    assert.equal(await second.locator('[data-field="subnetId"]').inputValue(),created?.id||'');
    assert.ok(!inventory.batch1.devices[id]?.networkInterfaces);
    assert.deepEqual(inventory.ipAllocations,original.ipAllocations);
    await page.evaluate(()=>closeModal(true));
    await page.locator('#modal-container').waitFor({state:'hidden'});
  }
  console.log('Address parity: original field order, reservation, primary indication and draft retained; one shortcut targets the later address on Cancel and Save');
}
async function checkAddressEntryFocus({page,context,address}){
  const editor=page.locator('#device-address-editor');
  const add=editor.getByRole('button',{name:'Add IP Address',exact:true});
  const open=async()=>{
    await page.evaluate(()=>{switchTab('devices');openDeviceModal('visual-device-2');});
    await page.getByRole('tab',{name:'Networking',exact:true}).click();
  };
  await open();
  await add.click();
  const row=editor.locator('[data-network-address]').last();
  const trigger=row.locator('[data-field="subnetId"] + .caffoot-select-host .caffoot-search-trigger');
  assert.ok(await trigger.evaluate(button=>button===document.activeElement));
  assert.equal(await row.locator('[data-field="subnetId"]').inputValue(),'');
  assert.equal(await row.locator('[data-field="address"]').inputValue(),'');
  assert.equal(await editor.locator('[data-network-address]').first().locator('[data-field="address"]').inputValue(),'10.0.10.2');
  await page.evaluate(()=>closeModal(true));
  await page.locator('#modal-container').waitFor({state:'hidden'});

  // With IPAM off, the ordinary editor still accepts basic IP records.
  const session=await (await context.request.get(address+'/api/session')).json();
  const result=await context.request.post(address+'/api/settings/features',{
    headers:{Origin:address,'X-CSRF-Token':session.csrf_token},
    data:{feature:'ipam',enabled:false,confirmDisable:true}
  });
  assert.equal(result.status(),200,await result.text());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await open();
  await add.click();
  assert.equal(await row.locator('[data-field="subnetId"]').count(),0);
  assert.ok(await row.locator('[data-field="address"]').evaluate(input=>input===document.activeElement));
  assert.equal(await row.locator('[data-field="address"]').inputValue(),'');
}

async function prepareSearchableSubnets({python,tmp}){
  python(`import sqlite3, sys
from pathlib import Path
from backend.inventory import reconstruct_inventory, stage_inventory
with sqlite3.connect(Path(sys.argv[1]) / 'inventory.sqlite3') as db:
 state = reconstruct_inventory(db)
 for number in range(20,28):
  state['subnets'].append(dict(id=f'focus-net-{number}',name=f'Fictional Network {number}',
   cidr=f'198.51.{number}.0/24',kind='network',purpose='LAN'))
 stage_inventory(db,state)`,[tmp]);
}

if(require.main===module)run(checkAddressPresentationParity).then(()=>run(checkAddressEntryFocus,{prepare:prepareSearchableSubnets})).then(()=>run(checkNetworkActionSpacing)).catch(error=>{console.error(error);process.exitCode=1;});
module.exports={checkNetworkActionSpacing,checkAddressPresentationParity,checkAddressEntryFocus,prepareSearchableSubnets};
