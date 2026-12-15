// Measure the Hardware and Networking actions in their approved panels.
const assert=require('node:assert/strict');
const {run}=require('../fixtures/browser-session.cjs');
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
    [hardwareRow+' > .device-interface-port-fields > button']:{count,size:{height:40},reachable:true,text:'Remove Interface'},
    '#device-interface-hardware > button':{count:1,size:{height:40},reachable:true,text:'Add Network Interface'},
    ...footer(width)
  }));
  const addressState=count=>fixture('#device-interface-editor','Devices Networking address actions',width=>({
    [networkingRow]:{count:2,css:rowStyle},
    [networkingRow+' > .device-network-actions']:{count:2,
      css:{columnGap:'10px',rowGap:'12px',marginTop:'12px',flexWrap:'wrap'},
      siblings:{selector:':scope > button',count:1,column:10,row:12}},
    [networkingRow+' > .device-network-actions > button']:{count:2,size:{height:40},reachable:true,text:'Add IP Address'},
    [networkingRow+' '+addresses]:{count:0},
    [directRow]:{count,css:rowStyle},
    [directRow+' > button']:{count,size:{height:40},reachable:true,text:'Remove Address'},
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
      '#device-address-editor .device-network-actions > button':{count:2,size:{height:40},reachable:true}
    })),
    'direct-populated':fixture(directRow,'Devices Networking direct address fields',width=>({
      [directRow]:{count:1,css:rowStyle},
      [directRow+' > .device-review-form-grid']:{siblings:gridGap(width)},
      ...fieldRules(directRow),
      [directRow+' > button']:{count:1,size:{height:40},reachable:true,text:'Remove Address'}
    })),
    ...Object.fromEntries(['port-group','wan'].map(kind=>{
      const row=(kind==='port-group'?'#device-port-groups':'#device-interface-editor')+' [data-network-'+kind+']';
      return [kind,fixture(row,'Devices editor '+kind+' rows',width=>({
        ...(kind==='port-group'?{
          '#device-port-groups':{css:{marginTop:width<=700?'12px':'16px'}},
          '#device-form-panel-hardware :has(+ #device-port-groups)':{next:'#device-port-groups',gap:width<=700?12:16}
        }:{}),
        [row]:{count:2,css:rowStyle},
        [row+' > .device-review-form-grid']:{siblings:gridGap(width),...(kind==='wan'?{next:':scope > button',gap:12}:{})},
        ...fieldRules(row),
        [row+(kind==='port-group'?' > .device-port-group-fields > button':' > button')]:{count:2,size:{height:40},reachable:true}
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

  await page.evaluate(()=>openDeviceModal('visual-device-2'));
  await tab('Hardware');
  await hardwareActions(0);await layout.measure(page,'hardware-start');
  await action(identity,'Add Network Interface').click();
  await focused(action(identity,'Add Network Interface'));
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
  await focused(direct.locator(addresses).getByLabel('IP Address',{exact:true}));
  await layout.measure(page,'direct-populated');
  assert.ok(await createSubnet.isVisible());

  await page.evaluate(()=>{closeModal(true);openDeviceModal();});
  await page.locator('#dev-type').selectOption('Router');
  await tab('Hardware');
  await action(identity,'Add Network Interface').click();
  await identity.getByLabel('Interface Name',{exact:true}).fill('Fictional Uplink');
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
    await wan.locator('[data-field="interfaceId"]').selectOption({label:'Fictional Uplink'});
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
if(require.main===module)run(checkNetworkActionSpacing).catch(error=>{console.error(error);process.exitCode=1;});
module.exports={checkNetworkActionSpacing};
