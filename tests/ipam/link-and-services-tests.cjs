// Cover the remaining Device-to-IPAM alias and documented service variants.
const assert=require('node:assert/strict');
const {run,state}=require('../fixtures/browser-session.cjs');
const {layoutSuite}=require('../fixtures/ui-layout.cjs');
async function checkLinkAndServices({page}){
 const one={count:1},action={count:1,reachable:true,title:true};
 const link=(blocked=false)=>({root:'.device-review-dialog:has(#device-ipam-link-form)',required:'#device-ipam-link-subnet'+(blocked?':disabled':''),role:'Devices and IPAM editor',source:'interface/screens/device-details.html:link-ipam-dialog',rules:width=>({
  '#device-ipam-link-subnet':one,'footer [type="submit"]':{...action,...(width<=700?{min:{height:44}}:{})},'footer [data-action="cancel-device-ipam-link"]':action,
  ...(blocked?{'footer [type="submit"]:disabled':one}:{})
 })});
 const services=rules=>({root:'#modal-content.ipam-modal',required:'#sub-network-services[open]',role:'IPAM editor with Devices read',source:'interface/application.js:installSubnetServiceEditor',rules:()=>rules});
 const layout=layoutSuite({link:link(),blocked:link(true),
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
 layout.finish();console.log('IPAM links and services: all six states passed.');
}
if(require.main===module)run(checkLinkAndServices,{profile:'placement'}).catch(error=>{console.error(error);process.exitCode=1});
module.exports={checkLinkAndServices};
