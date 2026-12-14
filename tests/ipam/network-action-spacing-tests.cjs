// Check actual sibling spacing through repeated Network Interfaces states.
const assert=require('node:assert/strict');
const {run}=require('../fixtures/browser-session.cjs');
const {layoutSuite}=require('../fixtures/ui-layout.cjs');
async function checkNetworkActionSpacing({page}){
  await page.evaluate(()=>openDeviceModal('visual-device-2'));
  const panel=page.locator('#device-interface-editor');await panel.locator('..').locator('summary').click();
  await panel.getByRole('button',{name:'Move Networking To Interfaces',exact:true}).click();
  await panel.locator('[data-network-edit="remove-address"]').click();
  const state=(required,count)=>({root:'.device-editor-dialog',required,role:'Devices editor network actions',source:'interface/application.js',cap:1320,
    rules:width=>({
      '[data-network-interface]':{count,css:{padding:'14px',marginTop:'14px',marginBottom:'14px',borderTopWidth:'1px',borderRadius:'12px'}},
      '[data-network-interface] > .device-network-actions':{count,siblings:{selector:':scope > button',count:2,column:10,row:12}},
      '.device-network-add-actions > button':{count:1,size:{height:40},reachable:true},
      '#device-interface-editor .device-review-form-grid':{siblings:{selector:':scope > label',column:width<=1100?12:16,row:width<=1100?12:16}},
      '#device-interface-editor .device-review-field':{fieldGap:6},
      '#device-interface-editor .device-review-field > span':{css:{fontSize:'12px',fontWeight:'750'},readable:true},
      '#device-interface-editor .device-network-actions > button':{size:{height:40},reachable:true},
      '.device-review-footer [type="submit"]':{min:{height:width<=700?44:38},reachable:true}
    })});
  const layout=layoutSuite({
    direct:{root:'.device-editor-dialog',required:'#device-address-editor .device-network-actions',
      role:'Devices editor direct address and WAN actions',source:'interface/styles/components.css',cap:1320,
      rules:()=>({'#device-address-editor .device-network-actions':{
        count:1,css:{columnGap:'10px',rowGap:'12px',marginTop:'12px',flexWrap:'wrap'},
        siblings:{selector:':scope > button',count:2,column:10,row:12}
      }})},
    'direct-populated':{root:'.device-editor-dialog',required:'#device-address-editor [data-network-address]',
      role:'Devices editor direct address fields',source:'interface/styles/components.css',cap:1320,
      rules:()=>({
        '#device-address-editor [data-network-address]':{count:1},
        '#device-address-editor [data-network-address] .device-review-field':{fieldGap:6},
        '#device-address-editor [data-network-address] .device-review-field > span':{
          css:{fontSize:'12px',fontWeight:'750'},readable:true
        },
        '#device-address-editor [data-network-address] :is(input:not([type="radio"]),select)':{size:{height:42}}
      })},
    empty:state('[data-network-interface]',1),repeated:state('[data-network-interface]',2),
    populated:state('[data-network-address]',2),removed:state('[data-network-interface]',2),remaining:state('[data-network-interface]',1),
    ...Object.fromEntries(['port-group','wan'].map(kind=>[kind,{
      root:'.device-editor-dialog',required:'[data-network-'+kind+']',role:'Devices editor '+kind+' rows',
      source:'interface/application.js',cap:1320,rules:width=>{
        const row='[data-network-'+kind+']';
        return {
          ...(kind==='port-group'?{
            '#device-port-groups':{css:{marginTop:width<=700?'12px':'16px'}},
            '#device-form-panel-hardware :has(+ #device-port-groups)':{next:'#device-port-groups',gap:width<=700?12:16}
          }:{}),
          [row]:{count:2,css:{padding:'14px',marginTop:'14px',marginBottom:'14px',borderTopWidth:'1px',borderRadius:'12px'}},
          [row+' > .device-review-form-grid']:{next:':scope > button',gap:12,siblings:{selector:':scope > label',column:width<=1100?12:16,row:width<=1100?12:16}},
          [row+' .device-review-field']:{fieldGap:6},
          [row+' .device-review-field > span']:{css:{fontSize:'12px',fontWeight:'750'},readable:true},
          [row+' :is(input,select)']:{size:{height:42}},
          [row+' > button']:{count:2,size:{height:40},reachable:true}
        };
      }
    }]))});
  const verifyGroups=async count=>{
    assert.equal(await panel.locator('[data-network-interface] > .device-network-actions').count(),count);
    for(const group of await panel.locator('[data-network-interface] > .device-network-actions').all()){
      assert.equal(await group.locator(':scope > [data-network-edit="add-address"]').count(),1);
      assert.equal(await group.locator(':scope > [data-network-edit="remove-interface"]').count(),1);
      assert.equal(await group.locator('input').count(),0);
    }
  };
  await verifyGroups(1);await layout.measure(page,'empty');
  await panel.getByRole('button',{name:'Add Interface',exact:true}).click();await verifyGroups(2);await layout.measure(page,'repeated');
  const second=panel.locator('[data-network-interface]').nth(1);await second.locator('[data-field="name"]').fill('Fictional Second Interface');
  await second.locator('[data-network-edit="add-address"]').click();await second.locator('[data-network-edit="add-address"]').click();
  await layout.measure(page,'populated');
  await second.locator('[data-network-edit="remove-address"]').first().click();await second.locator('[data-network-edit="remove-address"]').click();
  await verifyGroups(2);await layout.measure(page,'removed');
  await second.locator('[data-network-edit="remove-interface"]').click();await verifyGroups(1);await layout.measure(page,'remaining');await page.evaluate(()=>{closeModal(true);openDeviceModal();});
  await page.locator('#dev-type').selectOption('Router');
  await page.getByRole('tab',{name:'Networking',exact:true}).click();
  await layout.measure(page,'direct');
  await page.locator('#device-address-editor').getByRole('button',{name:'Add IP Address',exact:true}).click();
  await layout.measure(page,'direct-populated');
  await page.evaluate(()=>{closeModal(true);openDeviceModal();});
  await page.locator('#dev-type').selectOption('Router');
  await page.getByRole('tab',{name:'General',exact:true}).click();
  const router=page.locator('#device-interface-editor');await router.locator('..').locator('summary').click();
  await router.getByRole('button',{name:'Add Network Interface',exact:true}).click();
  await router.locator('[data-field="name"]').fill('Fictional Uplink');
  await page.getByRole('tab',{name:'Hardware',exact:true}).click();
  const hardware=page.locator('#device-port-groups');
  for(let index=0;index<2;index++){
    await hardware.getByRole('button',{name:'Add Port Group',exact:true}).click();
    const port=hardware.locator('[data-network-port-group]').nth(index);
    await port.locator('[data-field="portType"]').fill('RJ45');await port.locator('[data-field="count"]').fill('8');
  }
  await layout.measure(page,'port-group');
  await page.getByRole('tab',{name:'General',exact:true}).click();
  for(let index=0;index<2;index++){
    await router.getByRole('button',{name:'Add WAN Connection',exact:true}).click();
    const wan=router.locator('[data-network-wan]').nth(index);
    await wan.locator('[data-field="provider"]').fill('Fictional ISP '+index);await wan.locator('[data-field="interfaceId"]').selectOption({index:1});
  }
  await layout.measure(page,'wan');layout.finish();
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
  console.log('Network action grouping, actual sibling/field gaps, alignment, padding and reachability passed in eight states, including populated Port/WAN rows, at 1440/390/320 Light/Dark.');
}
if(require.main===module)run(checkNetworkActionSpacing).catch(error=>{console.error(error);process.exitCode=1;});
module.exports={checkNetworkActionSpacing};
