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
      '.device-network-add-actions':{count:1,siblings:{selector:':scope > button',count:2,column:10,row:12}},
      '#device-interface-editor .device-review-form-grid':{siblings:{selector:':scope > label',column:width<=1100?12:16,row:width<=1100?12:16}},
      '#device-interface-editor .device-review-field':{fieldGap:6},
      '#device-interface-editor .device-review-field > span':{css:{fontSize:'12px',fontWeight:'750'},readable:true},
      '#device-interface-editor .device-network-actions > button':{size:{height:40},reachable:true},
      '.device-review-footer [type="submit"]':{min:{height:width<=700?44:38},reachable:true}
    })});
  const layout=layoutSuite({empty:state('[data-network-interface]',1),repeated:state('[data-network-interface]',2),
    populated:state('[data-network-address]',2),removed:state('[data-network-interface]',2),remaining:state('[data-network-interface]',1),
    'ports-wan':{root:'.device-editor-dialog',required:'[data-network-port-group]',role:'Devices editor Port and WAN rows',source:'interface/application.js',cap:1320,rules:width=>({
      '[data-network-port-group],[data-network-wan]':{count:4,css:{padding:'14px',marginTop:'14px',marginBottom:'14px',borderTopWidth:'1px',borderRadius:'12px'}},
      '[data-network-port-group] > .device-review-form-grid,[data-network-wan] > .device-review-form-grid':{next:':scope > button',gap:12,siblings:{selector:':scope > label',column:width<=1100?12:16,row:width<=1100?12:16}},
      '[data-network-port-group] .device-review-field,[data-network-wan] .device-review-field':{fieldGap:6},
      '[data-network-port-group] .device-review-field > span,[data-network-wan] .device-review-field > span':{css:{fontSize:'12px',fontWeight:'750'},readable:true},
      '[data-network-port-group] input,[data-network-port-group] select,[data-network-wan] input,[data-network-wan] select':{size:{height:42}},
      '[data-network-port-group] > button,[data-network-wan] > button':{count:4,size:{height:40},reachable:true}
    })}});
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
  const router=page.locator('#device-interface-editor');await router.locator('..').locator('summary').click();
  await router.getByRole('button',{name:'Add Network Interface',exact:true}).click();
  await router.locator('[data-field="name"]').fill('Fictional Uplink');
  for(let index=0;index<2;index++){
    await router.getByRole('button',{name:'Add Port Group',exact:true}).click();
    const port=router.locator('[data-network-port-group]').nth(index);
    await port.locator('[data-field="portType"]').fill('RJ45');await port.locator('[data-field="count"]').fill('8');
    await router.getByRole('button',{name:'Add WAN Connection',exact:true}).click();
    const wan=router.locator('[data-network-wan]').nth(index);
    await wan.locator('[data-field="provider"]').fill('Fictional ISP '+index);await wan.locator('[data-field="interfaceId"]').selectOption({index:1});
  }
  await layout.measure(page,'ports-wan');layout.finish();
  await page.evaluate(()=>{closeModal(true);activeDeviceDetailsTab='inventory';switchTab('devices');});await page.locator('#inventory-view-selector').waitFor();
  assert.equal(await page.locator('#device-sort option[value="ip-asc"]').innerText(),'IP Address ↑');
  assert.equal(await page.locator('#device-sort option[value="ip-desc"]').innerText(),'IP Address ↓');
  await page.evaluate(()=>openDeviceDetailView('visual-device-2'));await page.getByRole('heading',{name:'At A Glance',exact:true}).waitFor();
  await page.evaluate(()=>{closeModal(true);openSubnetModal();});
  assert.equal(await page.locator('#sub-purpose option[value=""]').innerText(),'Select A Purpose...');
  console.log('Network action grouping, actual sibling/field gaps, alignment, padding and reachability passed in six states, including populated Port/WAN rows, at 1440/390/320 Light/Dark.');
}
if(require.main===module)run(checkNetworkActionSpacing).catch(error=>{console.error(error);process.exitCode=1;});
module.exports={checkNetworkActionSpacing};
