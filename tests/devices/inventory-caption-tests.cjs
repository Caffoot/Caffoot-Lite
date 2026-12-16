// Validate application-owned captions without applying Title Case to user data.
const assert=require('node:assert/strict');
const {run}=require('../fixtures/browser-session.cjs');
const {layoutSuite}=require('../fixtures/ui-layout.cjs');
async function checkInventoryCaptions({page,context,address}){
  const captions=()=>({
    'button:not(.caffoot-search-trigger)':{title:true,optional:true},
    'label:not(:has(> span))':{title:true,direct:true,optional:true},
    'label > span':{title:true,optional:true},
    'th':{title:true,optional:true},
    'summary':{title:true,optional:true},
    '.quality-title':{title:true,optional:true}
  });
  const fixture=(root,required,cap)=>({root,required,cap,role:'Devices reader/editor captions',source:'interface/application.js',rules:captions});
  const large=required=>fixture('.device-duplication-dialog',required,1320);
  const compact=required=>fixture('.inventory-view-dialog',required,580);
  const suite=layoutSuite({quality:fixture('#insight-quality','[data-value="needs-attention"]'),
    details:fixture('.device-details-dialog','.device-documentation-reasons',1320),
    chooser:fixture('.device-details-dialog','.device-menu[open] [data-action="duplicate-device-multiple"]',1320),number:large('#duplicate-count-count'),
    physical:large('#duplicate-0-name'),network:large('[data-network-interface]'),vm:large('#duplicate-0-status'),
    vertical:large('#duplicate-0-rackSide'),shelf:large('#duplicate-0-rackShelfAccessoryId'),
    toolbar:fixture('.device-toolbar','#inventory-view-selector'),save:compact('#inventory-view-name'),
    update:compact('button[type="submit"]'),manage:compact('[data-view-rename]')});
  const session=await(await context.request.get(address+'/api/session')).json(),headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const create=async(record,extra={})=>{const r=await context.request.post(address+'/api/devices/create',{headers,data:{record,...extra}});assert.equal(r.status(),200,await r.text());};
  const common={status:'Active',location:'Unknown',mountType:'On A Desk',primaryIp:'',typeDetails:{}};
  await create({...common,id:'caption-switch',name:'Fictional caption source',type:'Switch'},
    {networking:{details:{networkInterfaces:[{id:'new-'+crypto.randomUUID(),name:'LAN',portType:'RJ45',addresses:[]}]},reviews:{}}});
  await create({...common,id:'caption-pdu',name:'Fictional caption PDU',type:'PDU',pduMountingOrientation:'Vertical (0U)'});
  await create({...common,id:'caption-printer',name:'Fictional caption printer',type:'Printer'});
  await create({...common,id:'caption-host',name:'Fictional caption host',type:'Server - Physical',location:'Office',typeDetails:{serverService_Hypervisor:true,hypervisorProduct:'KVM'}});
  await create({...common,id:'caption-vm',name:'Fictional caption VM',type:'Server - Virtual',isVirtual:true,status:'Powered Off',mountType:'Not Applicable',location:'Office',virtualHostId:'caption-host',virtualPlatform:'KVM'});
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>{switchTab('devices');activeDeviceDetailsTab='overview';deviceIntelligenceTab='quality';renderContent();});
  await suite.measure(page,'quality');await page.evaluate(()=>openDeviceDetailView('caption-switch'));await suite.measure(page,'details');await page.evaluate(()=>closeModal(true));
  await page.evaluate(()=>openDeviceDetailView('caption-switch'));await page.locator('summary[data-action="duplicate-device-from-details"]').click();await suite.measure(page,'chooser');
  await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();await page.locator('#duplicate-count-count').waitFor();await suite.measure(page,'number');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();await suite.measure(page,'physical');
  await page.locator('[data-duplicate-details="0"] > summary').click();await page.locator('[data-network-interface]').waitFor();await suite.measure(page,'network');await page.evaluate(()=>closeModal(true));
  await page.evaluate(()=>openDeviceDetailView('caption-vm'));await page.locator('summary[data-action="duplicate-device-from-details"]').click();await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();await page.locator('#duplicate-count-count').waitFor();await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  await page.locator('[data-duplicate-details="0"] > summary').click();await suite.measure(page,'vm');await page.evaluate(()=>closeModal(true));
  for(const [source,mount,fixture] of [['caption-pdu','Rack Mounted','vertical'],['caption-printer','Shelf Mounted','shelf']]){
    await page.evaluate(id=>openDeviceDetailView(id),source);await page.locator('summary[data-action="duplicate-device-from-details"]').click();await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();await page.locator('#duplicate-count-count').waitFor();await page.getByRole('button',{name:'Review Devices',exact:true}).click();
    await page.locator('[data-duplicate-details="0"] > summary').click();await page.locator('#duplicate-0-mountType').selectOption(mount);
    await suite.measure(page,fixture);await page.evaluate(()=>closeModal(true));
  }
  await page.evaluate(()=>{activeDeviceDetailsTab='inventory';switchTab('devices');});await page.locator('#inventory-view-selector').waitFor();
  await page.getByRole('button',{name:'Save View',exact:true}).click();await suite.measure(page,'save');
  // Mixed user spelling is deliberately retained and excluded from caption checks.
  await page.locator('#inventory-view-name').fill('my personal <view>');await page.locator('#inventory-view-form button[type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.locator('#device-search').fill('temporary');await suite.measure(page,'toolbar');
  await page.getByRole('button',{name:'Update View',exact:true}).click();await suite.measure(page,'update');await page.evaluate(()=>closeModal(true));
  await page.getByRole('button',{name:'Manage Views',exact:true}).click();await suite.measure(page,'manage');
  suite.finish();
  console.log('Explicit rendered captions and layout: 13 Batch 2 states × Light/Dark × 1440/390/320 passed; user names and selected values are excluded.');
}
if(require.main===module)run(checkInventoryCaptions).then(()=>run(checkAttentionColour)).catch(error=>{console.error(error);process.exitCode=1});
module.exports={checkInventoryCaptions};

async function checkAttentionColour({page,context,address}){
  const session=await(await context.request.get(address+'/api/session')).json();
  const response=await context.request.post(address+'/api/devices/create',{headers:{Origin:address,'X-CSRF-Token':session.csrf_token},data:{record:{id:'colour-switch',name:'Fictional Colour Switch',type:'Switch',status:'Active',location:'Unknown',mountType:'On A Desk',primaryIp:'',typeDetails:{}}}});
  assert.equal(response.status(),200,await response.text());await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  for(const [theme,expected] of [['light','rgb(185, 28, 28)'],['dark','rgb(252, 165, 165)']]){
    await page.evaluate(theme=>{switchTab('devices');activeDeviceDetailsTab='overview';deviceIntelligenceTab='quality';caffootSetTheme(theme);renderContent();},theme);
    assert.equal(await page.locator('.quality-needs-attention').evaluate(node=>getComputedStyle(node).color),expected);
  }
  console.log('Nonzero Needs Attention count uses the approved red in both Light and Dark Mode.');
}
module.exports.checkAttentionColour=checkAttentionColour;
