// Validate application-owned captions without applying Title Case to user data.
const assert=require('node:assert/strict');
const {run,state}=require('../fixtures/browser-session.cjs');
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
if(require.main===module)run(checkInventoryCaptions).then(()=>run(checkAttentionColour)).then(()=>run(checkRecordedPublicLabels,{prepare:prepareRecordedPublicLabels})).catch(error=>{console.error(error);process.exitCode=1});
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

// Keep deliberately retained catalogue keys separate from their public names.
function prepareRecordedPublicLabels({python,tmp}) {
  python(`import sqlite3, sys
from pathlib import Path
from backend.inventory import reconstruct_inventory, stage_inventory
with sqlite3.connect(Path(sys.argv[1]) / 'inventory.sqlite3') as db:
 s = reconstruct_inventory(db)
 s['serverFunctions'] = [{'key':'serverService_Database','label':'Fictional Data Role','archived':True}]
 s['installedSoftware'] = [
  {'key':'customSoftware_rand_a123','label':'Acme Dynamics eXact','deviceTypes':['Desktop']},
  {'key':'catalogSoftware_libreoffice','label':'Office Renamed','deviceTypes':['Desktop'],'archived':True}]
 d = next(x for x in s['devices'] if x['id']=='visual-device-4')
 d['typeDetails'] = {'catalogSoftware_microsoft_sql_server':True,'catalogSoftware_previous_tool':True,
  'customSoftware_rand_unknown':True,'customSoftware_rand_a123':True,'catalogSoftware_libreoffice':True,
  'MicrosoftOffice':True,'customServerFunction_rand_unknown':True}
 d['previousTypeDetails'] = [{'type':'Desktop','details':{'catalogSoftware_previous_tool':True,
  'customSoftware_rand_unknown':True,'customSoftware_rand_a123':True,'catalogSoftware_microsoft_sql_server':True,
  'scannerAdf':'yes','poeSupport':'some'}}]
 host = next(x for x in s['devices'] if x['id']=='visual-device-5')
 host['typeDetails'].update(catalogSoftware_microsoft_sql_server=True,softwarePlatform='Windows Server',customSoftware_rand_other=True,serverService_Database=True)
 stage_inventory(db,s)`,[tmp]);
}
async function checkRecordedPublicLabels({page,context,browser,address,errors}) {
  const before=await state(page);
  const variants=[
    ['catalogSoftware_microsoft_sql_server','Microsoft SQL Server',2,['Legacy-Test-01','Reception-PC']],
    ['catalogSoftware_previous_tool','Previous Tool',1,['Reception-PC']],
    ['customSoftware_rand_unknown','Previously Recorded Software (Name Not Recorded)',1,['Reception-PC']],
    ['customSoftware_rand_other','Previously Recorded Software (Name Not Recorded)',1,['Legacy-Test-01']],
    ['serverService_Database','Fictional Data Role',1,['Legacy-Test-01']],
    ['customServerFunction_rand_unknown','Previously Recorded Server Service (Name Not Recorded)',1,['Reception-PC']],
    ['customSoftware_rand_a123','Acme Dynamics eXact',1,['Reception-PC']],
    ['catalogSoftware_libreoffice','Office Renamed',1,['Reception-PC']],
    ['MicrosoftOffice','Microsoft Office',1,['Reception-PC']]
  ];
  const chart=async()=>{await page.evaluate(()=>{activeDeviceDetailsTab='overview';deviceIntelligenceTab='software';switchTab('devices');});};
  await chart();
  for(const [key,label,count,matches] of variants){
    const bar=page.locator('.intelligence-chart-row[data-kind="service"][data-value="'+key+'"]');
    await bar.waitFor();
    assert.equal(await bar.getAttribute('aria-label'),`View ${count} device${count===1?'':'s'} for ${label}`);
    assert.equal((await bar.innerText()).trim(),label+'\n'+count);
    await bar.click();
    const inventory=page.locator('[data-device-panel="inventory"]');
    await inventory.waitFor();
    assert.ok((await inventory.innerText()).includes('Software / Service: '+label),label);
    assert.deepEqual((await inventory.locator('button.device-name').allTextContents()).sort(),matches.sort());
    assert.equal(await page.evaluate(()=>deviceServiceFilter),key);
    await chart();
  }
  // A configured name that happens to resemble a key must not be rewritten.
  await page.evaluate(()=>{activeDeviceDetailsTab='software';renderContent()});
  const row=page.locator('[data-software-row]').filter({hasText:'Acme Dynamics eXact'});
  await row.getByRole('button',{name:'View Devices',exact:true}).click();
  assert.equal(await page.evaluate(()=>deviceServiceFilter),'customSoftware_rand_a123');
  assert.match(await page.locator('[data-device-panel="inventory"]').innerText(),/Software \/ Service: Acme Dynamics eXact/);
  assert.deepEqual(await page.locator('[data-device-panel="inventory"] button.device-name').allTextContents(),['Reception-PC']);
  await page.evaluate(()=>openDeviceDetailView('visual-device-4'));
  await page.locator('#device-details-tab-software').click();
  const detail=page.locator('#device-details-panel-software');
  for(const label of ['Microsoft SQL Server','Previous Tool','Previously Recorded Software (Name Not Recorded)','Acme Dynamics eXact','Office Renamed','Microsoft Office'])
    assert.ok((await detail.innerText()).includes(label),label);
  await page.locator('#device-details-tab-history').click();
  const history=page.locator('#device-details-panel-history');
  await history.locator('summary').click();
  assert.match(await history.innerText(),/Workstation PC — Saved Configuration 1/);
  for(const [label,value] of [['Previous Tool','Yes'],['Previously Recorded Software (Name Not Recorded)','Yes'],['Acme Dynamics eXact','Yes'],['Microsoft SQL Server','Yes'],['Automatic Document Feeder','Yes'],['PoE Support','Some Ports Support PoE']]){
    const field=history.locator('dt').filter({hasText:label});
    assert.equal(await field.count(),1,label);
    assert.equal(await field.evaluate(el=>el.nextElementSibling.textContent),value);
  }
  await page.locator('[data-action="edit-device-from-details"]').click();
  await page.locator('#device-editor-form').waitFor();
  await page.locator('#device-form-tab-software').click();
  for(const [key,label] of variants.filter(([key,,,names])=>names.includes('Reception-PC')&&key!=='customServerFunction_rand_unknown')){
    const input=page.locator('#device-editor-form input[data-device-detail-field="'+key+'"]');
    await input.waitFor({state:'attached'});
    assert.ok(await input.isChecked(),key);
    assert.equal((await input.locator('..').innerText()).trim(),label);
  }
  await page.evaluate(()=>closeModal(true));
  assert.deepEqual((await state(page)).devices,before.devices);
  assert.deepEqual((await state(page)).settings,before.settings);
  console.log('Persisted software/service keys: actual chart names and counts, drill-down identity and rows, catalogue View Devices, Details, History and retained editor labels; inventory and settings unchanged.');
  await page.evaluate(()=>openDeviceDetailView('visual-device-5'));
  await page.locator('summary[data-action="duplicate-device-from-details"]').click();
  await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();
  await page.locator('#duplicate-count-count').waitFor();
  assert.match(await page.locator('.device-review-facts').innerText(),/Microsoft SQL Server\s+Yes/);
  assert.doesNotMatch(await page.locator('.device-review-facts').innerText(),/catalogSoftware_microsoft_sql_server|customSoftware_rand_other/);
  await page.evaluate(()=>closeModal(true));
  await chart();
  for(const theme of ['light','dark'])for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:width===1440?950:844});
    await page.evaluate(theme=>caffootSetTheme(theme),theme);
    const bar=page.locator('.intelligence-chart-row[data-value="customSoftware_rand_unknown"]');
    await bar.scrollIntoViewIfNeeded();
    const geometry=await bar.evaluate(button=>{
      const span=button.querySelector('.intelligence-chart-label span'),count=button.querySelector('.intelligence-chart-label strong');
      const label=span.getBoundingClientRect(),number=count.getBoundingClientRect(),bounds=button.getBoundingClientRect();
      return {fits:label.right<=number.left+1&&number.right<=bounds.right+1&&label.left>=bounds.left-1,overflow:span.scrollWidth-span.clientWidth,documentOverflow:document.documentElement.scrollWidth-innerWidth};
    });
    assert.ok(geometry.fits&&geometry.overflow<=1&&geometry.documentOverflow<=1,JSON.stringify({theme,width,geometry}));
    if(process.env.CAFFOOT_VALIDATION_SCREENSHOTS&&width===320&&theme==='dark')await page.screenshot({path:process.env.CAFFOOT_VALIDATION_SCREENSHOTS+'/public-labels-chart-320-dark.png'});
  }
  await page.setViewportSize({width:1440,height:950});await page.evaluate(()=>caffootSetTheme('light'));
  if(process.env.CAFFOOT_VALIDATION_SCREENSHOTS)await page.screenshot({path:process.env.CAFFOOT_VALIDATION_SCREENSHOTS+'/public-labels-chart.png'});
  const session=await(await context.request.get(address+'/api/session')).json(),headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const login={username:'labelreader',password:'Fictional staff password'};
  const staff=await context.request.post(address+'/api/staff-members',{headers,data:{firstName:'Fictional',lastName:'Label Reader',login}});
  assert.equal(staff.status(),200,await staff.text());
  const assigned=await context.request.post(address+'/api/equipment/assignments',{headers,data:{recipientKind:'staff',recipientId:(await staff.json()).staffMember.id,devices:[{id:'visual-device-4',revision:0}]}});
  assert.equal(assigned.status(),200,await assigned.text());
  const employee=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:950}});
  try{
    await employee.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//,route=>route.abort());
    assert.equal((await employee.request.post(address+'/api/login',{headers:{Origin:address},data:login})).status(),200);
    const ep=await employee.newPage();ep.on('pageerror',error=>errors.push(error.message));await ep.goto(address+'/account#my-tickets');await ep.locator('#app[aria-busy="false"]').waitFor();
    await ep.evaluate(()=>switchTab('equipment'));
    await ep.locator('[data-my-equipment-detail="visual-device-4"]').click();
    const equipment=ep.locator('.my-equipment-details[open]');
    await equipment.locator('.my-equipment-software').waitFor();
    const installed=await equipment.locator('.my-equipment-software li').allTextContents();
    assert.deepEqual(installed.sort(),['Acme Dynamics eXact','Microsoft Office','Microsoft SQL Server','Office Renamed'].sort());
    await ep.keyboard.press('Escape');
    await ep.evaluate(()=>switchTab('my-tickets'));await ep.locator('[data-employee-ticket-create]').click();
    const form=ep.locator('#service-desk-create-form');await form.locator('[name="equipment"]').selectOption('0');await form.locator('[name="categoryId"]').selectOption({label:'Software / Applications'});
    const picker=form.locator('[name="affectedSoftware"]:enabled');await picker.waitFor();
    const choices=await picker.locator('option').evaluateAll(nodes=>nodes.map(node=>[node.value,node.textContent]));
    for(const [key,label] of variants.filter(([key,,,names])=>names.includes('Reception-PC')&&!key.startsWith('customServerFunction_')))assert.deepEqual(choices.find(([value])=>value===key),[key,label]);
    assert.deepEqual(choices.find(([value])=>value==='other'),['other','Other / Not Listed']);
    assert.equal(choices.some(([key])=>key==='customServerFunction_rand_unknown'),false);
    await picker.selectOption('customSoftware_rand_unknown');assert.equal(await picker.inputValue(),'customSoftware_rand_unknown');
    if(process.env.CAFFOOT_VALIDATION_SCREENSHOTS)await ep.screenshot({path:process.env.CAFFOOT_VALIDATION_SCREENSHOTS+'/public-labels-ticket.png'});
    await form.locator('[name="subject"]').fill('Fictional recorded software problem');await form.locator('[name="description"]').fill('Please help identify the application.');
    const pending=ep.waitForResponse(r=>r.url().endsWith('/api/service-desk/personal/tickets')&&r.request().method()==='POST');
    await ep.locator('button[form="service-desk-create-form"]').click();const submitted=await pending;
    assert.equal(submitted.status(),201,await submitted.text());const ticket=await submitted.json();
    await ep.locator('[data-ticket-rows] [data-ticket-open="'+ticket.id+'"]').first().click();
    await ep.getByText('Previously Recorded Software (Name Not Recorded)',{exact:true}).waitFor();
    console.log('Employee My Equipment retains existing named choices only; actual Affected Software picker retains original identifiers and ticket records the selected readable caption.');
  }finally{await employee.close();}

}
module.exports.checkRecordedPublicLabels=checkRecordedPublicLabels;
module.exports.prepareRecordedPublicLabels=prepareRecordedPublicLabels;
