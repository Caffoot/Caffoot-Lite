// Approved #572, including Steve's superseding in-pool static amendment.
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const {run,state}=require('../fixtures/browser-session.cjs');
async function checkDhcpReservations({page,context,address}) {
  const {layoutSuite}=require('../fixtures/ui-layout.cjs');
  const pool=(count,extra)=>({root:'#modal-content.ipam-modal',role:'IPAM editor',required:'#dhcp-pool-review',
    source:'interface/application.js',cap:1030,rules:width=>{
      const primary={count:1,reachable:true,...(width<=700?{min:{height:44}}:{})};
      return {'.ipam-modal-actions [type="submit"]':{...primary,text:'Save Changes'},
        '.ipam-modal-actions [data-action="cancel-subnet-modal"]':{...primary,text:'Cancel'},
        '#dhcp-pool-review select':{count},'#pool-select-all':{count:1},
        '#pool-bulk-static,#pool-bulk-dhcp':{count:2,title:true,reachable:true},...extra};
    }});
  const layout=layoutSuite({
    pending:pool(4,{'#pool-bulk-static:disabled,#pool-bulk-dhcp:disabled':{count:2}}),
    mixed:pool(4,{'#pool-static-advisory':{count:1,contrast:true}}),
    leaving:pool(2,{'#pool-bulk-dhcp:disabled':{count:1},'#pool-bulk-static:enabled':{count:1}}),
    protected:pool(2,{'.ipam-review-blocked':{count:1},'#pool-select-2,#pool-action-2':{count:0,present:0}})
  });
  const session=await(await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const post=async(url,data)=>{const r=await context.request.post(address+url,{headers,data});assert.equal(r.status(),200,await r.text());return r.json();};
  await post('/api/ipam/allocation/save',{ip:'10.0.10.100',record:{status:'Reserved',hostname:'Fictional static equipment',notes:'Retain fictional address note'}});
  await post('/api/devices/create',{record:{id:'fixed-printer',name:'Fictional Fixed Printer',type:'Printer',mountType:'On A Desk',location:'Office',primaryIp:'10.0.10.101'}});
  await post('/api/ipam/allocation/save',{ip:'10.0.10.108',record:{status:'Reserved',hostname:'Fictional second static'}});
  await post('/api/ipam/allocation/save',{ip:'10.0.10.109',record:{status:'Reserved',hostname:'Fictional second fixed reservation'}});
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>{switchTab('ipam');openSubnetModal('net-0');});
  await page.locator('#sub-purpose').selectOption('LAN');
  for (const selector of ['#sub-optional-details','#sub-network-services']) {
    if (!await page.locator(selector).evaluate(details => details.open)) await page.locator(selector+' > summary').click();
  }
  await page.locator('#sub-dhcp-enabled').check();await page.locator('[name="sub-dhcp-mode"][value="custom"]').check();
  await page.locator('#sub-dhcp-from').fill('10.0.10.100');await page.locator('#sub-dhcp-to').fill('10.0.10.110');
  const save=page.locator('form[data-form-action="subnet"] button[type="submit"]');
  await save.click();await page.locator('#dhcp-pool-review').waitFor();
  const choices=()=>page.locator('#dhcp-pool-review select').evaluateAll(es=>es.map(e=>e.value));
  const advisory=page.locator('#pool-static-advisory');
  assert.equal(await page.locator('#pool-static-ack').count(),0);
  assert.ok(!await advisory.isVisible());
  const bulkStatic=page.locator('#pool-bulk-static'),bulkDhcp=page.locator('#pool-bulk-dhcp');
  const choice=i=>page.locator('#pool-action-'+i),select=i=>page.locator('#pool-select-'+i);
  assert.deepEqual(await choices(),['','','','']);
  await layout.measure(page,'pending');
  assert.ok(await save.isDisabled());
  assert.ok(await bulkStatic.isDisabled());assert.ok(await bulkDhcp.isDisabled());
  assert.ok(!(await state(page)).subnets.find(s=>s.id==='net-0').dhcpPool);
  // Steve's reported overwrite case: select all, make individual choices, then
  // ensure no bulk action can override those four explicit confirmations.
  await page.locator('#pool-select-all').check();
  for(const [i,status] of ['Assigned','DHCP Reservation','Assigned','DHCP Reservation'].entries())await choice(i).selectOption(status);
  assert.deepEqual(await choices(),['Assigned','DHCP Reservation','Assigned','DHCP Reservation']);
  for(let i=0;i<4;i++){assert.ok(await select(i).isDisabled());assert.ok(!await select(i).isChecked());}
  assert.ok(await bulkStatic.isDisabled());assert.ok(await bulkDhcp.isDisabled());
  assert.ok(await save.isEnabled());
  assert.ok(await advisory.isVisible());
  await layout.measure(page,'mixed');
  // Reopen the draft choices and exercise both named bulk operations.
  for(let i=0;i<4;i++)await choice(i).selectOption('');
  await select(0).check();await select(2).check();await bulkStatic.click();
  assert.deepEqual(await choices(),['Assigned','','Assigned','']);
  await page.locator('#pool-select-all').check();
  assert.ok(!await select(0).isChecked());assert.ok(!await select(2).isChecked());
  await bulkDhcp.click();
  assert.deepEqual(await choices(),['Assigned','DHCP Reservation','Assigned','DHCP Reservation']);
  assert.ok(await save.isEnabled());
  assert.equal(await advisory.innerText(),'Ensure statically assigned addresses within the DHCP pool are excluded from dynamic allocation on your DHCP server.');
  await choice(2).selectOption('');assert.ok(await save.isDisabled());
  await choice(2).selectOption('DHCP Reservation');assert.ok(await save.isEnabled());
  await choice(0).selectOption('DHCP Reservation');assert.ok(!await advisory.isVisible());
  await choice(0).selectOption('Assigned');
  await choice(2).selectOption('Assigned');assert.ok(await advisory.isVisible());assert.ok(await save.isEnabled());
  for(const theme of ['light','dark']){
    await page.evaluate(theme=>caffootSetTheme(theme),theme);
    for(const width of [1440,390]){
      await page.setViewportSize({width,height:950});
      assert.ok(await page.locator('#modal-content > .modal-scroll-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'DHCP review overflow');
      assert.ok(await choice(0).evaluate(el=>el.getBoundingClientRect().width>0));
      await choice(0).focus();assert.ok(await choice(0).evaluate(el=>el===document.activeElement));
      assert.ok(await advisory.isVisible());
      assert.equal(await page.locator('#pool-static-ack').count(),0);
    }
  }
  await page.setViewportSize({width:1440,height:950});await page.evaluate(()=>caffootSetTheme('light'));
  assert.ok(!(await state(page)).subnets.find(s=>s.id==='net-0').dhcpPool);
  await save.click();await page.locator('#modal-container').waitFor({state:'hidden'});
  let saved=await state(page);
  assert.equal(saved.ipAllocations['10.0.10.100'].staticInDhcpPoolConfirmed,true);
  assert.equal(saved.devices.find(d=>d.id==='fixed-printer').dhcpReservation,true);
  // A smaller range must retain each leaving address and must not offer a new
  // fixed DHCP reservation outside the proposed pool.
  await page.evaluate(()=>openSubnetModal('net-0'));
  await page.locator('#sub-dhcp-to').fill('10.0.10.102');
  await save.click();await page.locator('#dhcp-pool-review').waitFor();
  assert.deepEqual(await choices(),['','']);
  await page.locator('#pool-select-all').check();
  assert.ok(await bulkDhcp.isDisabled());assert.ok(await bulkStatic.isEnabled());
  assert.equal(await page.locator('#modal-content').evaluate(el=>el.scrollTop),0);
  await layout.measure(page,'leaving');
  await bulkStatic.click();
  assert.deepEqual(await choices(),['Assigned','Assigned']);
  assert.ok(!await advisory.isVisible());assert.ok(await save.isEnabled());
  assert.deepEqual(await choice(0).locator('option').evaluateAll(es=>es.map(e=>e.value)),['','Assigned']);
  assert.deepEqual(await choice(1).locator('option').evaluateAll(es=>es.map(e=>e.value)),['','Assigned','Reserved']);
  await choice(1).selectOption('Reserved');assert.ok(await save.isEnabled());
  await page.locator('#sub-dhcp-to').fill('10.0.10.110');
  assert.equal(await page.locator('#dhcp-pool-review').count(),0);
  assert.equal(await save.innerText(),'Save Subnet');
  assert.deepEqual((await state(page)).subnets,saved.subnets);
  assert.deepEqual((await state(page)).ipAllocations,saved.ipAllocations);
  // Open a fresh editor so the previous range input cannot fire a delayed
  // change event and invalidate this fictional blocked-address review.
  // The existing backend checks cover real conflicts without changing these records.
  await page.evaluate(()=>{closeModal(true);openSubnetModal('net-0');});
  await page.locator('#sub-dhcp-to').waitFor();
  await page.evaluate(()=>renderPoolReview(document.querySelector('form[data-form-action="subnet"]'),[
    {ip:'192.0.2.10',owner:'Fictional entering',status:'Reserved',entering:true,blocked:false,reason:'Address enters the proposed pool'},
    {ip:'192.0.2.11',owner:'Fictional leaving',status:'DHCP Reservation',entering:false,blocked:false,reason:'Address leaves the documented pool'},
    {ip:'192.0.2.12',owner:'Fictional conflict',status:'Assigned',entering:true,blocked:true,reason:'Conflicting ownership'}
  ]));
  await page.locator('#pool-select-all').check();
  assert.equal(await select(2).count(),0);assert.equal(await choice(2).count(),0);
  assert.ok(await page.locator('.ipam-review-blocked').isVisible());
  assert.ok(await bulkDhcp.isDisabled());assert.ok(await bulkStatic.isEnabled());
  await bulkStatic.click();assert.ok(await save.isDisabled());
  assert.ok(await advisory.isVisible());
  assert.match(await page.locator('#pool-review-summary').innerText(),/1 Blocked/);
  await layout.measure(page,'protected');
  await page.evaluate(()=>closeModal(true));
  assert.deepEqual((await state(page)).subnets,saved.subnets);
  await page.evaluate(()=>{selectedSubnetId='net-0';activeIpamTab='addresses';ipViewRange='all';renderContent();});
  const summary=await page.evaluate(()=>calculateSubnetUtilisationSummary(appState.subnets.find(s=>s.id==='net-0')));
  assert.equal(saved.ipAllocations['10.0.10.108'].staticInDhcpPoolConfirmed,true);
  assert.equal(saved.ipAllocations['10.0.10.109'].status,'DHCP Reservation');
  assert.equal(summary.reservation,2);assert.equal(summary.inPoolStatic,2);assert.equal(summary.dhcp,7);assert.equal(summary.poolTotal,11);
  const report=await page.evaluate(()=>buildInventoryReportData().subnets.find(n=>n.cidr==='10.0.10.0/24'));
  assert.equal(report.reservation,2);assert.equal(report.dhcp,7);
  const pendingReport=page.waitForEvent('download');
  await page.evaluate(()=>downloadInventoryReportCsv('subnets'));
  const subnetCsv=fs.readFileSync(await (await pendingReport).path(),'utf8');
  assert.match(subnetCsv,/"DHCP Reservation","DHCP Pool"/);
  assert.ok(subnetCsv.split('\r\n').some(row=>row.includes('"10.0.10.0/24"')&&row.endsWith(',"2","7","Gateway Configured","10.0.10.1","","Recorded inventory only"')));
  assert.equal(summary.assigned+summary.reserved+summary.reservation+summary.dhcp+summary.available,254);
  // Exercise all supported CIDRs with fictional in-memory display state only.
  // Unknown historical records must not silently become Available or DHCP Pool.
  const partitions=await page.evaluate(()=>{
    const original=appState, results=[];
    try{
      for(let prefix=23;prefix<=30;prefix++){
        const subnet={id:'count-test',kind:'network',cidr:'192.0.2.0/'+prefix,gateway:'192.0.2.1',
          dhcpPool:{mode:'custom',from:'192.0.2.2',to:prefix===30?'192.0.2.2':'192.0.2.4'}};
        appState={...original,devices:[],subnets:[subnet],ipAllocations:prefix===30
          ?{'192.0.2.2':{status:'DHCP Reservation'}}
          :{'192.0.2.2':{status:'Assigned',staticInDhcpPoolConfirmed:true},'192.0.2.3':{status:'DHCP Reservation'},'192.0.2.5':{status:'Reserved'}}};
        const valid=calculateSubnetUtilisationSummary(subnet);
        appState.ipAllocations['192.0.2.2']={status:'Historical status'};
        if(prefix!==30)appState.ipAllocations['192.0.2.6']={status:'Historical status'};
        const invalid=calculateSubnetUtilisationSummary(subnet);
        results.push({prefix,valid,invalid,inPool:effectiveIpStatus(subnet,'192.0.2.2'),
          outside:prefix===30?null:effectiveIpStatus(subnet,'192.0.2.6')});
      }
    }finally{appState=original;}
    return results;
  });
  for(const {prefix,valid,invalid,inPool,outside} of partitions){
    const capacity=2**(32-prefix)-2;
    assert.equal(valid.capacity,capacity);
    assert.equal(valid.assigned+valid.reserved+valid.reservation+valid.dhcp+valid.available,capacity);
    assert.equal(valid.poolTotal,prefix===30?1:3);
    assert.equal(invalid.poolTotal,valid.poolTotal);
    assert.equal(invalid.unknown,prefix===30?1:2);
    assert.equal(invalid.assigned+invalid.reserved+invalid.reservation+invalid.dhcp+invalid.available+invalid.unknown,capacity);
    assert.equal(inPool,'Unknown');
    if(outside!==null){assert.equal(outside,'Unknown');assert.equal(invalid.available,valid.available-1);}
  }
  const renderedHistory=await page.evaluate(()=>{
    const original=appState.ipAllocations;
    try{
      appState.ipAllocations={...original,'10.0.10.103':{status:'Historical status'},
        '10.0.10.104':{status:'DHCP Reservation'},'10.0.10.111':{status:'Reserved',reservedForDeviceId:'missing-device'},
        '10.0.10.1':{status:'Assigned'}};
      renderContent();
      const card=[...document.querySelectorAll('.ipam-address-card')].find(e=>e.textContent.includes('10.0.10.103'));
      const label=ip=>[...document.querySelectorAll('.ipam-address-card')]
        .find(e=>e.dataset.ip===ip)?.querySelector('.ipam-owner')?.textContent;
      return {text:card?.textContent,classes:card?.className,warning:document.querySelector('#ipam-util .ipam-warning')?.textContent,
        labels:['10.0.10.103','10.0.10.104','10.0.10.105','10.0.10.111','10.0.10.1'].map(label)};
    }finally{appState.ipAllocations=original;renderContent();}
  });
  assert.match(renderedHistory.text,/Unknown/);assert.doesNotMatch(renderedHistory.classes,/\b(?:available|dhcp-pool)\b/);
  assert.match(renderedHistory.warning,/^1 historical address requires review and is not counted as Available or dynamic pool addresses\.$/);
  assert.deepEqual(renderedHistory.labels,['Address Requires Review','No Hostname Recorded','Dynamic Range','Missing Reserved Device','Assigned To Network Device']);
  const audit=await page.evaluate(()=>{
    const change={kind:'IPAM',before:{status:'Assigned'},after:{status:'DHCP Reservation'}};
    const rows=auditReadableRows('Status',change.before.status,change.after.status,change,false,['status']);
    const unrelated=auditReadableRows('Status','Assigned','Available',{kind:'Device'},false,['status']);
    return {rows,unrelated,original:change.before.status};
  });
  assert.match(audit.rows.join(''),/Static Address/);
  assert.match(audit.rows.join(''),/DHCP Reservation/);
  assert.match(audit.unrelated.join(''),/>Assigned</);
  assert.equal(audit.original,'Assigned');
  const numbers=page.locator('#ipam-util .ipam-util-numbers');
  const explanation=page.locator('#ipam-util > .ipam-pool-explanation');
  assert.equal(await numbers.locator(':scope > div').count(),5);
  assert.equal(await numbers.locator(':scope > :not(div)').count(),0);
  assert.match(await explanation.innerText(),/Configured pool total: 11.*not live free leases/);
  assert.ok(!summary.next.startsWith('10.0.10.10'));
  await page.locator('#ipam-status-filter').selectOption('DHCP Reservation');
  assert.equal(await page.locator('.ipam-address-card').count(),2);
  for(const card of await page.locator('.ipam-address-card').all())assert.match(await card.innerText(),/DHCP Reservation/);
  await page.locator('#ipam-status-filter').selectOption('All');
  // Individual address editor: explicit fixed reservation and release; native confirmation is deliberate.
  await page.evaluate(()=>openIpModal('10.0.10.102'));
  await page.locator('#ip-status').selectOption('DHCP Reservation');await page.locator('#ip-hostname').fill('Fictional standalone reservation');
  page.once('dialog',dialog=>dialog.accept());await page.locator('form[data-form-action="ip"] button[type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
  saved=await state(page);assert.equal(saved.ipAllocations['10.0.10.102'].status,'DHCP Reservation');assert.ok(!saved.ipAllocations['10.0.10.102'].deviceId);
  const palettes={light:{available:['rgb(241, 245, 249)','rgb(71, 85, 105)'],assigned:['rgb(243, 232, 255)','rgb(107, 33, 168)'],reserved:['rgb(254, 243, 199)','rgb(133, 77, 14)'],'dhcp-pool':['rgb(219, 234, 254)','rgb(30, 64, 175)'],'dhcp-reservation':['rgb(204, 251, 241)','rgb(17, 94, 89)']},
    dark:{available:['rgb(51, 65, 85)','rgb(226, 232, 240)'],assigned:['rgb(88, 28, 135)','rgb(243, 232, 255)'],reserved:['rgb(113, 63, 18)','rgb(254, 243, 199)'],'dhcp-pool':['rgb(30, 58, 138)','rgb(219, 234, 254)'],'dhcp-reservation':['rgb(19, 78, 74)','rgb(204, 251, 241)']}};
  for(const theme of ['light','dark']){
    await page.evaluate(theme=>caffootSetTheme(theme),theme);
    const rendered=await page.locator('.ipam-address-card').evaluateAll(es=>es.map(e=>({classes:e.className,bg:getComputedStyle(e).backgroundColor,fg:getComputedStyle(e).color,text:e.innerText})));
    for(const [key,expected] of Object.entries(palettes[theme])){
      const card=rendered.find(c=>c.classes.split(' ').includes(key));assert.ok(card,'Missing '+key);
      assert.deepEqual([card.bg,card.fg],expected,theme+' card '+key);
      const legend=page.locator('.ipam-legend .'+key);
      assert.deepEqual(await legend.evaluate(e=>[getComputedStyle(e).backgroundColor,getComputedStyle(e).color]),expected,theme+' legend '+key);
      const label=page.locator('.ipam-address-card.'+key+' .status').first();
      assert.deepEqual(await label.evaluate(e=>[getComputedStyle(e).backgroundColor,getComputedStyle(e).color]),['rgba(0, 0, 0, 0)',expected[1]],theme+' status label '+key);
      assert.ok(card.text.trim());
    }
    await page.locator('.ipam-address-card').first().focus();assert.ok(await page.locator('.ipam-address-card').first().evaluate(e=>e===document.activeElement));
    for(const width of [1440,390]){
      await page.setViewportSize({width,height:950});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal page overflow');
      const dynamicLabel=page.locator('.ipam-address-card.dhcp-pool .ipam-owner').first();
      assert.equal(await dynamicLabel.innerText(),'Dynamic Range');
      assert.ok(await dynamicLabel.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1),'Dynamic Range label clipped');
      if(process.env.CAFFOOT_CAPTURE_DIR){fs.mkdirSync(process.env.CAFFOOT_CAPTURE_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.CAFFOOT_CAPTURE_DIR,`572-address-statuses-${theme}-${width}.png`),fullPage:true});}
    }
  }
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(()=>{caffootSetTheme('light');openIpModal('10.0.10.102');});
  await page.locator('#ip-status').selectOption('Available');page.once('dialog',d=>d.accept());await page.locator('form[data-form-action="ip"] button[type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
  assert.equal((await state(page)).ipAllocations['10.0.10.102'].status,'Available');
  console.log('#572 mixed pool review, explicit choices and advisory-only static guidance, exact counts, filter, independent reservation/release, rendered palette and responsive keyboard checks passed.');
  layout.finish();
}
if(require.main===module)run(checkDhcpReservations).then(()=>run(checkDeviceAddressModes)).catch(e=>{console.error(e);process.exitCode=1});
module.exports={checkDhcpReservations};

async function checkDeviceAddressModes({page,context,address}){
  const session=await(await context.request.get(address+'/api/session')).json();const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const old=(await state(page)).subnets.find(s=>s.id==='net-0'),pool={...old,dhcpPool:{mode:'custom',from:'10.0.10.100',to:'10.0.10.170'}};
  const vlans=(await state(page)).vlans.filter(v=>Number(v.vlanId)===Number(old.vlan));
  const r=await context.request.post(address+'/api/ipam/subnets/save',{headers,data:{changes:[{collection:'subnets',id:old.id,record:pool,expected:old}],expectedVlans:vlans}});assert.equal(r.status(),200,await r.text());
  const ordinary=await context.request.post(address+'/api/devices/create',{headers,data:{record:{id:'ordinary-reserved',name:'Fictional Ordinary Reserved',type:'Printer',mountType:'On A Desk',location:'Office',primaryIp:'10.0.10.90',ipReserved:true}}});
  assert.equal(ordinary.status(),200,await ordinary.text());
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>{switchTab('devices');openDeviceModal();});await page.locator('#dev-name').fill('Fictional DHCP Device');await page.locator('#dev-type').selectOption('Printer');await page.locator('#dev-location').selectOption('Office');
  await page.locator('#device-form-tab-networking').click();await page.locator('#dev-subnet').selectOption('net-0');await page.locator('#dev-reservation').selectOption('dhcp');await page.locator('#dev-ip').fill('10.0.10.165');
  const submit=()=>page.locator('button[form="device-editor-form"][type="submit"]').click();
  page.once('dialog',d=>d.accept());await submit();await page.locator('#modal-container').waitFor({state:'hidden'});
  let d=(await state(page)).devices.find(d=>d.name==='Fictional DHCP Device');assert.equal(d.dhcpReservation,true);
  const pendingDevices=page.waitForEvent('download');
  await page.evaluate(()=>downloadInventoryReportCsv('devices'));
  const csv=fs.readFileSync(await (await pendingDevices).path(),'utf8');
  const rows=csv.split('\r\n');
  assert.ok(rows.some(row=>row.startsWith('"Fictional Ordinary Reserved",')&&row.endsWith(',"Yes","Reserved","Not Recorded",""')));
  assert.ok(rows.some(row=>row.startsWith('"Fictional DHCP Device",')&&row.endsWith(',"No","DHCP Reservation","Not Recorded",""')));
  await page.evaluate(id=>openDeviceModal(id),d.id);await page.locator('#device-form-tab-networking').click();
  const choices=await page.locator('#dev-ip-available option').evaluateAll(es=>es.map(e=>e.value).filter(Boolean));
  assert.equal(choices.length,50);assert.ok(choices.includes('10.0.10.165'));
  assert.equal(await page.locator('#dev-ip-available').inputValue(),'10.0.10.165');
  await page.evaluate(()=>closeModal(true));
  await page.evaluate(id=>duplicateDevice(id),d.id);await page.locator('#device-form-tab-networking').click();assert.equal(await page.locator('#dev-ip').inputValue(),'');assert.equal(await page.locator('#dev-reservation').inputValue(),'');await page.evaluate(()=>closeModal(true));
  await page.evaluate(id=>openDeviceModal(id),d.id);await page.locator('#device-form-tab-networking').click();await page.locator('#dev-reservation').selectOption('');
  page.once('dialog',dialog=>{assert.match(dialog.message(),/real DHCP server/);return dialog.accept();});await submit();await page.locator('#modal-container').waitFor({state:'hidden'});
  assert.equal((await state(page)).ipAllocations['10.0.10.165'].staticInDhcpPoolConfirmed,true);
  await page.evaluate(id=>openDeviceModal(id),d.id);await page.locator('#device-form-tab-networking').click();await page.locator('#dev-reservation').selectOption('dhcp');
  assert.equal(await page.locator('#dev-ip-available option[value="10.0.10.165"]').count(),0);
  // Deliberately hold the old cancellation while immediately reopening the
  // same Device. A fresh reservation must not start ahead of cancellation.
  const ordering=await page.evaluate(id=>{
    const original=window.fetch,calls=[];
    let release;
    const hold=new Promise(resolve=>{release=resolve;});
    window.fetch=function(url,...args){
      if(url==='/api/devices/edit/cancel'){
        calls.push('cancel');
        return hold.then(()=>original.call(this,url,...args));
      }
      if(url==='/api/devices/edit/start')calls.push('start');
      return original.call(this,url,...args);
    };
    try{
      closeModal(true);
      openDeviceModal(id);
      return calls.slice();
    }finally{window.fetch=original;release();}
  },d.id);
  assert.deepEqual(ordering,['cancel'],'Reopen must wait for the previous cancellation');
  await page.locator('#device-form-tab-networking').click();
  await page.locator('#dev-ip').fill('');
  let releaseMessage;
  page.once('dialog',async dialog=>{releaseMessage=dialog.message();await dialog.accept();});
  const releaseSave=page.waitForResponse(response=>response.url()===address+'/api/devices/edit/save'&&response.request().method()==='POST');
  await submit();
  const released=await releaseSave;assert.equal(released.status(),200,await released.text());
  await page.locator('#modal-container').waitFor({state:'hidden'});
  assert.match(releaseMessage,/Released address returns to the documented DHCP Pool/);
  assert.match(releaseMessage,/No new IP is allocated/);assert.doesNotMatch(releaseMessage,/New type:/);
  assert.equal((await state(page)).ipAllocations['10.0.10.165'].status,'Available');
  await page.evaluate(id=>openDeviceModal(id),d.id);await page.locator('#device-form-tab-networking').click();await page.locator('#dev-dhcp-assigned').check();await page.locator('#dev-subnet').selectOption('net-0');await submit();await page.locator('#modal-container').waitFor({state:'hidden'});
  d=(await state(page)).devices.find(x=>x.id===d.id);assert.equal(d.dhcpAssigned,true);assert.equal(d.primaryIp,'');assert.ok(!d.dhcpReservation);
  // Delete a fixed Device through its real Details action; cancellation must
  // retain both records, then confirmation must release only the active link.
  await page.evaluate(()=>openDeviceModal());await page.locator('#dev-name').fill('Fictional Deletion Device');
  await page.locator('#dev-type').selectOption('Printer');await page.locator('#dev-location').selectOption('Office');
  await page.locator('#device-form-tab-networking').click();await page.locator('#dev-subnet').selectOption('net-0');
  await page.locator('#dev-reservation').selectOption('dhcp');await page.locator('#dev-ip').fill('10.0.10.166');
  page.once('dialog',dialog=>dialog.accept());await submit();await page.locator('#modal-container').waitFor({state:'hidden'});
  const deletionState=await state(page),deleting=deletionState.devices.find(x=>x.name==='Fictional Deletion Device');
  await page.evaluate(id=>openDeviceDetailView(id),deleting.id);
  const deleteButton=page.locator('.device-details-dialog [data-action="delete-device-from-details"]');
  let dialogs=0;
  const cancelRelease=async dialog=>{dialogs++;if(dialogs===1)await dialog.accept();else await dialog.dismiss();};
  page.on('dialog',cancelRelease);await deleteButton.click();
  await page.waitForFunction(()=>!document.querySelector('[data-action="delete-device-from-details"]').disabled);
  page.off('dialog',cancelRelease);assert.equal(dialogs,2);
  assert.deepEqual((await state(page)).ipAllocations['10.0.10.166'],deletionState.ipAllocations['10.0.10.166']);
  assert.ok((await state(page)).devices.some(x=>x.id===deleting.id));
  const messages=[];
  const acceptRelease=async dialog=>{messages.push(dialog.message());await dialog.accept();};
  page.on('dialog',acceptRelease);await deleteButton.click();
  await page.locator('#modal-container').waitFor({state:'hidden'});page.off('dialog',acceptRelease);
  assert.equal(messages.length,2);assert.match(messages[1],/Released address returns to the documented DHCP Pool/);
  const afterDelete=await state(page);assert.ok(!afterDelete.devices.some(x=>x.id===deleting.id));
  assert.equal(afterDelete.ipAllocations['10.0.10.166'].status,'Available');
  console.log('#572 Device new fixed reservation, safe duplicate, explicit same-IP static conversion, reviewed release, dynamic DHCP Assigned and reviewed deletion passed.');
}
module.exports.checkDeviceAddressModes=checkDeviceAddressModes;
