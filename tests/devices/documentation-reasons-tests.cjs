// Check the same authorised reasons in cards, filters and Device Details.
const assert=require('node:assert/strict');
const {run,state}=require('../fixtures/browser-session.cjs');
const {layoutSuite}=require('../fixtures/ui-layout.cjs');

async function checkDocumentationReasons({page,context,address,tmp,python,credentials,mfaCode}){
  const session=await(await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const create=async record=>{
    const response=await context.request.post(address+'/api/devices/create',{headers,data:{record}});
    assert.equal(response.status(),200,await response.text());
  };
  await create({id:'documentation-switch',name:'Fictional Documentation Switch With A Long Descriptive Name',type:'Switch',
    location:'Unknown',status:'Active',mountType:'On A Desk',primaryIp:'',typeDetails:{}});
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>{switchTab('devices');activeDeviceDetailsTab='overview';deviceIntelligenceTab='quality';renderContent();});
  const expected=(await state(page)).deviceDocumentationReasons;
  const layout=layoutSuite({
    quality:{root:'#insight-quality',required:'[data-value="needs-attention"]',role:'Devices reader',source:'interface/screens/devices.html',rules:()=>({'.quality-needs-attention':{count:1,contrast:true}})},
    reasons:{root:'.device-details-dialog',required:'.device-documentation-reasons',role:'Devices reader',source:'interface/screens/devices.html',cap:1320}
  });
  for(const key of ['needs-attention','type','location','ip']){
    const count=Object.values(expected).filter(reasons=>key==='needs-attention'?reasons.length:reasons.includes(key)).length;
    assert.equal(await page.locator(`[data-kind="missing"][data-value="${key}"] .quality-number`).innerText(),String(count));
    await page.locator(`[data-kind="missing"][data-value="${key}"]`).click();
    assert.deepEqual(await page.evaluate(()=>getVisibleDevices().map(d=>d.id).sort()),Object.keys(expected).filter(id=>key==='needs-attention'?expected[id].length:expected[id].includes(key)).sort());
    await page.evaluate(()=>{activeDeviceDetailsTab='overview';deviceIntelligenceTab='quality';renderContent();});
  }
  await layout.measure(page,'quality');
  await page.locator('[data-kind="missing"][data-value="needs-attention"]').focus();
  await page.keyboard.press('Enter');
  const row=page.locator('tr').filter({has:page.locator('[data-action="view-device"][data-id="documentation-switch"]')});
  assert.match(await row.innerText(),/Location Not Established[\s\S]*Network Address Not Recorded/);
  await row.locator('[data-action="view-device"]').first().click();
  assert.match(await page.locator('#device-details-panel-overview').innerText(),/Needs Attention[\s\S]*Location Not Established/);
  await layout.measure(page,'reasons');
  await page.evaluate(()=>closeModal(true));
  // Save a real correction through the retained reservation/editor path.
  await page.evaluate(()=>openDeviceModal('documentation-switch'));
  await page.locator('#dev-location').selectOption('Office');
  await page.locator('#device-form-tab-networking').click();
  await page.locator('#dev-dhcp-assigned').check();
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  await page.locator('#modal-container').waitFor({state:'hidden'});
  assert.deepEqual((await state(page)).deviceDocumentationReasons['documentation-switch'],[]);
  assert.equal(await page.evaluate(()=>getVisibleDevices().some(d=>d.id==='documentation-switch')),false);
  await page.evaluate(()=>{deviceSearchTerm='Fictional Documentation';deviceMissingFilter='';renderContent();});
  assert.equal(await page.evaluate(()=>getVisibleDevices().length),1);
  await create({id:'documentation-reader',name:'Fictional Reader Switch',type:'Switch',location:'Unknown',status:'Active',mountType:'On A Desk',primaryIp:'',typeDetails:{}});
  python(`import sqlite3,sys
from backend.permissions import create_user
c=sqlite3.connect(sys.argv[1]); c.execute('PRAGMA foreign_keys=ON')
owner=c.execute("SELECT id FROM accounts WHERE username='owner'").fetchone()[0]
reader=create_user(c,owner,'reader','Fictional-Reader-Password')
c.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?',(sys.argv[2],reader))
c.execute("INSERT INTO account_permission_overrides VALUES(?,'Devices','read')",(reader,)); c.commit()
`,[tmp+'/inventory.sqlite3',credentials.secret]);
  await context.clearCookies();
  const login=await context.request.post(address+'/api/login',{headers:{Origin:address},data:{username:'reader',password:'Fictional-Reader-Password',mfa_code:mfaCode(credentials.secret)}});
  assert.equal(login.status(),200,await login.text());
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>{switchTab('devices');openDeviceDetailView('documentation-reader');});
  assert.ok(await page.locator('.device-details-edit-action').isHidden());
  assert.match(await page.locator('#device-details-panel-overview').innerText(),/Network Address Not Recorded/);
  await page.evaluate(()=>closeModal(true));
  python("import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); c.execute(\"UPDATE account_permission_overrides SET level='deny' WHERE section='Devices'\"); c.commit()",[tmp+'/inventory.sqlite3']);
  const denied=await context.request.get(address+'/api/inventory/state');
  assert.equal(denied.status(),403);
  const deniedState=await denied.json();
  assert.ok(!Object.hasOwn(deniedState,'devices'));
  assert.ok(!Object.hasOwn(deniedState,'deviceDocumentationReasons'));
  layout.finish();
  console.log('Documentation cards/filter/row/details equivalence and Light/Dark 1440/390/320 layout checks passed.');
}
if(require.main===module)run(checkDocumentationReasons).catch(error=>{console.error(error);process.exitCode=1});
module.exports={checkDocumentationReasons};
