// Check the rendered history, keyboard dismissal and the actual downloaded export.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {run} = require('../fixtures/browser-session.cjs');

async function checkAudit({page, context, address}) {
  const {layoutSuite}=require('../fixtures/ui-layout.cjs');
  const one={count:1}, action={count:1,title:true,reachable:true};
  const panel=(root,required,rules)=>({role:'administrator',root,required,
    source:'interface/screens/audit-trail.html',rules:()=>rules});
  const toolbar=panel('.audit-toolbar','#q',{
    '#area':one,'#action':one,'#actor':one,'label':{count:4,title:true,contrast:true},'#reset-filters':action
  });
  const auditDetails=panel('.audit-modal[role="dialog"]','#audit-detail-title',{'.app-modal-close':{count:1,reachable:true}});
  const layout=layoutSuite({actor:toolbar,empty:toolbar,blocked:auditDetails,unknown:auditDetails});
  // Display labels follow the UI standard without changing stored audit data.
  const recordedMfaChange = await page.evaluate(() => {
    const before = Object.freeze({mfaMandatory: false});
    const after = Object.freeze({mfaMandatory: true});
    const markup = auditAccessDifferences(before, after).join('');
    const template = document.createElement('template');
    template.innerHTML = markup;
    return [...template.content.querySelectorAll('b, .before, .after')].map(part => part.textContent);
  });
  assert.deepEqual(recordedMfaChange, ['Roles And Permissions — MFA Mandatory', 'No', 'Yes']);
  // Recorded names must be shown safely even after the live record has changed.
  const events = [
    {at:'2026-12-01T09:00:00Z',actor:'Unauthenticated',outcome:'Failed',reason:'Sign-in credentials rejected',
      changes:[{kind:'Security',action:'Failed',label:'Sign In',fields:[]}]},
    {at: '2026-12-03T10:00:00Z', actor: 'Recorded owner', outcome: 'Succeeded', reason: 'Inventory saved',
      changes: [{kind: 'Device', action: 'Updated', label: 'Old label', fields: ['name', 'status'],
        recordSubject: {kind: 'Device', id: 'reusable-id', name: '<img src=x onerror=alert(1)>'},
        before: {name: 'Old name', status: 'Active'}, after: {name: 'New name', status: 'Active'}}]},
    {at: '2026-12-04T10:00:00Z', actor:'Unauthenticated', outcome:'Blocked', reason:'Repeated sign-in failures; temporary login throttle applied',
      changes:[{kind:'Security',action:'Blocked',label:'Sign In',fields:[]}]},
    {at:'2026-12-01T10:00:00Z',actor:'Local host operator',reason:'Historical operation',
      changes:[{kind:'Security',label:'Sign In',fields:[]}]},
    {at: '2026-12-02T10:00:00Z', reason: 'Account changed', changes: [
      {kind: 'Account', action: 'Disabled', label: 'Reader', fields: ['Active'],
        recordSubject: {kind: 'Account', id: '2', name: 'Recorded reader'}, before: {active: true}, after: {active: false}}]}
  ];
  await page.route('**/api/inventory/state', async route => {
    const response = await route.fetch();
    const inventory = await response.json();
    await route.fulfill({response, json: {...inventory, changeHistory: events}});
  });
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('audit'));
  assert.equal(await page.locator('#main-content .audit-tabs [aria-selected="true"]').count(), 1);
  assert.equal(await page.locator('#main-content .subnav, #sidebar .subnav').count(), 0);
  await page.locator('.section-heading h2').filter({hasText: 'Recent Activity'}).waitFor({state:'visible'});
  // Shared heading typography and spacing, with the existing narrow wrapping and theme colours.
  const heading = page.locator('.section-heading').filter({has: page.getByRole('heading', {name: 'Recent Activity', exact: true})});
  const viewport = page.viewportSize();
  const originalTheme = await page.evaluate(() => caffootThemePreference());
  for (const theme of ['light', 'dark']) {
    await page.evaluate(theme => caffootSetTheme(theme), theme);
    await heading.waitFor({state:'visible'});
    for (const width of [731, 730]) {
      await page.setViewportSize({width, height: viewport.height});
      const actual = await heading.evaluate(el => {
        const box = getComputedStyle(el), title = getComputedStyle(el.querySelector('h2')), description = getComputedStyle(el.querySelector('p'));
        return [title.fontSize, description.fontSize, box.gap, box.marginBottom, description.lineHeight, box.flexWrap, title.color, description.color];
      });
      assert.deepEqual(actual, ['18px', '13px', '12px', '15px', '19.5px', width <= 730 ? 'wrap' : 'nowrap',
        theme === 'dark' ? 'rgb(241, 245, 249)' : 'rgb(38, 61, 85)',
        theme === 'dark' ? 'rgb(192, 205, 221)' : 'rgb(78, 105, 129)']);
    }
  }
  await page.setViewportSize(viewport);
  await page.evaluate(theme => caffootSetTheme(theme), originalTheme);
  await heading.waitFor({state:'visible'});
  assert.equal(await page.locator('#main-content .group-title').count(), 0);
  const rows = page.locator('#activity-results tr[data-audit-index]');
  assert.equal(await rows.count(), 5);
  assert.equal(await rows.filter({hasText:'Recorded reader'}).locator('.time').innerText(),'02/12/2026 10:00:00');
  assert.equal(await page.locator('#stat-actors').innerText(),'1');
  await page.getByLabel('Performed By').selectOption('Unauthenticated');
  await layout.measure(page,'actor');
  assert.equal(await rows.filter({visible:true}).count(),2);
  await rows.filter({visible:true}).first().getByRole('button',{name:'View Details'}).click();
  assert.match(await page.getByRole('dialog').innerText(),/Blocked/);
  await layout.measure(page,'blocked');
  await page.keyboard.press('Escape');
  await page.locator('[data-action="audit-reset-filters"]').click();
  await page.getByLabel('Action',{exact:true}).selectOption('Failed');
  await rows.filter({visible:true}).getByRole('button',{name:'View Details'}).click();
  assert.ok(!await page.getByRole('dialog').getByText('Target Account',{exact:true}).count());
  assert.ok(!await page.getByRole('dialog').getByText('Unknown account',{exact:true}).count());
  await page.keyboard.press('Escape');
  await page.locator('[data-action="audit-reset-filters"]').click();
  await page.getByLabel('Action',{exact:true}).selectOption('Not Recorded');
  await rows.filter({visible:true}).getByRole('button',{name:'View Details'}).click();
  assert.match(await page.getByRole('dialog').innerText(),/Result[\s\S]*Not Recorded/);
  assert.equal(await page.getByRole('dialog').getByText('Only values captured in this event and available to your account are shown.',{exact:true}).count(),1);
  await layout.measure(page,'unknown');
  await page.keyboard.press('Escape');
  await page.locator('[data-action="audit-reset-filters"]').click();
  assert.equal(await page.locator('.audit-screen img').count(), 0);
  await page.getByLabel('Search actor, record or event').fill('newly absent record');
  await layout.measure(page,'empty');
  assert.ok(await page.locator('#audit-no-matches').isVisible());
  await page.locator('[data-action="audit-reset-filters"]').click();
  await page.getByLabel('Area', {exact: true}).selectOption('Devices');
  assert.equal(await rows.filter({visible: true}).count(), 1);
  assert.equal(await page.locator('#result-count').innerText(),'1 matching event');
  const details = page.locator('#activity-results tr[data-area="Devices"] [data-action="audit-view-detail"]');
  await details.click();
  const dialog = page.getByRole('dialog', {name: 'Device Updated'});
  assert.ok(await dialog.isVisible());
  assert.match(await dialog.innerText(),/When \(UTC\)\s+03\/12\/2026 10:00:00/i);
  assert.ok(await dialog.getByText('Displayed Record',{exact:true}).isVisible());
  assert.match(await dialog.innerText(), /Old name[\s\S]*New name/);
  assert.equal(await dialog.getByText('Only values captured in this event and available to your account are shown.',{exact:true}).count(),1);
  assert.equal(await dialog.locator('details[open]').count(),0);
  assert.ok(await page.getByRole('button', {name: 'Close event details'}).evaluate(button => button === document.activeElement));
  await dialog.getByText('Technical Details',{exact:true}).click();
  assert.ok(await dialog.getByText('Original Recorded Label',{exact:true}).isVisible());
  await dialog.getByText('Technical Details',{exact:true}).click();
  await page.keyboard.press('Escape');
  assert.ok(await details.evaluate(button => button === document.activeElement));
  await page.locator('[data-action="audit-reset-filters"]').click();
  await page.getByLabel('Action', {exact: true}).selectOption('Disabled');
  assert.equal(await rows.filter({visible: true}).count(), 1);
  assert.match(await rows.filter({visible: true}).innerText(), /Recorded reader/);
  await page.locator('[data-action="audit-reset-filters"]').click();
  await page.getByLabel('Performed By').selectOption('unknown');
  assert.equal(await rows.filter({visible: true}).count(), 1);
  assert.match(await rows.filter({visible:true}).first().innerText(),/Not Recorded/);
  assert.equal(await rows.filter({visible:true}).first().getAttribute('data-actor-recorded'),'false');
  await page.locator('#tab-coverage').click();
  const coverage=page.locator('#pane-coverage');
  assert.equal(await coverage.locator('.coverage-row').filter({hasText:'User and permission changes'}).locator('.coverage-status').innerText(),'Recorded');
  assert.equal(await coverage.locator('.coverage-row').filter({hasText:'Sign-in & MFA'}).locator('.coverage-status').innerText(),'Recorded');
  assert.ok(await coverage.getByText('Account creation, enable/disable, deletion, roles and individual section permissions',{exact:true}).isVisible());
  assert.ok(await coverage.getByText('Completed sign-ins, rejected and blocked credential attempts (subject to limits), confirmed MFA and security-related account changes',{exact:true}).isVisible());
  assert.ok(await coverage.getByText('New events record the actor and outcome where known. Older records retain the information originally recorded.',{exact:true}).isVisible());
  assert.match(await coverage.innerText(),/100 observations per fixed UTC 15-minute period/);
  await page.locator('#tab-assets').click();
  assert.equal(await page.locator('#tab-assets').getAttribute('aria-selected'), 'true');
  await page.getByLabel('Find A Record').fill('Recorded reader');
  assert.equal(await page.locator('#asset-list .asset-item').count(), 1);
  assert.match(await page.locator('#asset-timeline').innerText(), /Recorded reader/);
  const timeline=page.locator('#asset-timeline .timeline-entry');
  assert.match(await timeline.innerText(),/02\/12\/2026 10:00:00 UTC/);
  const timelineCount=await timeline.count();
  assert.equal(await page.locator('#asset-timeline .subtitle').innerText().then(text=>text.split(' · ')[0]),timelineCount+' saved '+(timelineCount===1?'change':'changes'));
  assert.deepEqual(await page.locator('.audit-stat .label').allTextContents(),['Recorded Events','Inventory Activity','Accounts & Security','Recorded Users']);
  const detailAction=timeline.getByRole('button',{name:'View Event Details'});
  for(const theme of ['light','dark']){
    await page.evaluate(theme=>caffootSetTheme(theme),theme);
    for(const width of [1440,390]){
      await page.setViewportSize({width,height:950});
      await timeline.waitFor();
      assert.equal(await timeline.evaluate(el=>getComputedStyle(el).flexDirection),width===390?'column':'row');
      assert.equal(await timeline.evaluate(el=>getComputedStyle(el).borderTopWidth),'1px');
      await detailAction.focus();
      await page.keyboard.press('Enter');
      await page.getByRole('dialog').waitFor();
      assert.match(await page.getByRole('dialog').innerText(),/Recorded reader/);
      await page.keyboard.press('Escape');
      assert.ok(await detailAction.evaluate(el=>el===document.activeElement));
    }
  }
  await page.setViewportSize(viewport);
  await page.evaluate(theme=>caffootSetTheme(theme),originalTheme);
  const downloadPromise = page.waitForEvent('download');
  await page.locator('[data-action="export-audit"]').click();
  const download = await downloadPromise;
  assert.match(download.suggestedFilename(), /^caffoot_lite_audit_.*\.json$/);
  const exported = JSON.parse(await fs.readFile(await download.path(), 'utf8'));
  assert.deepEqual(exported.events, events);
  assert.ok(Number.isFinite(Date.parse(exported.exportedAt)));
  await page.unroute('**/api/inventory/state');
  // Check the same authorised events through the list, timeline, details and export.
  const presentationEvent = change => ({
    at:'2026-12-05T10:00:00Z',actor:'Fictional technician',outcome:'Succeeded',reason:'Inventory saved',
    changes:[{kind:'Rack',action:'Updated',label:'acc-archive',fields:['startU'],
      recordSubject:{kind:'Rack Accessory',id:'acc-archive'},...change}]
  });
  const samples = [
    presentationEvent({before:{startU:13},after:{startU:6}}),
    presentationEvent({label:'Meeting Room Patch Panel',recordSubject:{kind:'Rack Accessory',id:'acc-named',name:'Meeting Room Patch Panel'},
      before:{type:'patch',face:'front',startU:13},after:{type:'patch',face:'rear',startU:6}}),
    presentationEvent({label:'acc-rail',recordSubject:{kind:'Rack Accessory',id:'acc-rail'},
      fields:['side'],before:{type:'pdu_vertical',side:'left'},after:{type:'pdu_vertical',side:'right'}}),
    presentationEvent({label:'Renamed Panel',recordSubject:{kind:'Rack Accessory',id:'acc-rename',name:'Renamed Panel'},
      fields:['name'],before:{name:'Old Panel',startU:2},after:{name:'Renamed Panel',startU:2}}),
    presentationEvent({action:'Deleted',label:'Fictional Rack · Shelf U4 (Front)',fields:['rackShelfAccessoryId'],
      recordSubject:{kind:'Rack Accessory',id:'acc-shelf',name:'Office Shelf'},
      before:{type:'shelf',rackId:'rack-archive',face:'front',startU:4}}),
    presentationEvent({action:'Deleted',label:'rack-archive · Shelf U4 (Front)',fields:['rackShelfAccessoryId'],
      recordSubject:{kind:'Rack Accessory',id:'acc-shelf',name:'rack-archive · Shelf U4 (Front)'},
      before:{type:'shelf',rackId:'rack-archive',face:'front',startU:4}})
  ];
  const previousPlacement=presentationEvent({kind:'Device',label:'Fictional Historical Device',recordSubject:{kind:'Device',id:'historical-device',name:'Fictional Historical Device'},
    fields:['type','mountType','rackSide'],before:{type:'Desktop',mountType:'Desktop',rackSide:'left'},
    after:{type:'Server - Physical',mountType:'Under-Desk Mounted',rackSide:'right'}});
  const staff = presentationEvent({kind:'Staff Member',label:'fictional-staff-reference',recordSubject:undefined,
    fields:['Active'],before:{Active:true},after:{Active:false}});
  staff.reason='Staff directory updated';
  const setting = presentationEvent({kind:'Settings',label:'installedSoftware',fields:[],recordSubject:undefined});
  const feature = presentationEvent({kind:'Settings',label:'it_assets',fields:['Enabled'],recordSubject:undefined,
    before:{enabled:false},after:{enabled:true}});
  feature.reason='Optional feature setting changed';
  const batch = presentationEvent({kind:'IPAM',action:'Created',label:'192.0.2.0/27',fields:[],
    recordSubject:{kind:'Subnet',id:'192.0.2.0/27'}});
  batch.reason='Created 1 subnet(s): 192.0.2.0/27 – 192.0.2.0/27 · No single Address Block';
  const allocation = presentationEvent({kind:'Device',action:'Assigned',label:'dev-history',
    recordSubject:{kind:'Device',id:'dev-history',name:'Workshop laptop'},fields:['Assignment'],
    after:{staffId:'private-reference-for-test',assignedAt:'2026-12-05'}});
  allocation.reason='Initial equipment allocation';
  const movement = presentationEvent({kind:'IT Assets',action:'Issued',label:'Equipment',recordSubject:undefined,
    fields:['Stock Movement'],after:{movementId:18}});
  const lifecycle={at:'2025-01-01T00:30:15+01:00',actor:'Recorded owner',reason:'Equipment Lifecycle dates changed',
    changes:[{kind:'Device',action:'Updated',label:'Office laptop',fields:['Purchase Date','Warranty Expiry'],
      before:{'Purchase Date':'2024-02-29','Warranty Expiry':null},after:{'Purchase Date':'2024-06-05','Warranty Expiry':'2025-01-01'}}]};
  const calendar={at:'2024-12-31T23:59:59Z',actor:'Recorded owner',reason:'Service Desk calendar changed',
    changes:[{kind:'Settings',action:'Updated',label:'Excluded Dates',fields:['2025-01-01'],
      recordSubject:{kind:'Settings',name:'Excluded date 2025-01-01',id:'service-desk:excluded-date:2025-01-01'},
      before:{value:null},after:{value:'2024-01-02',effectiveAt:'2024-12-31T23:59:59.123456Z'}}]};
  const presentationEvents=JSON.parse(JSON.stringify([...samples,staff,setting,feature,batch,allocation,movement,previousPlacement,lifecycle,calendar]));
  await page.route('**/api/inventory/state',async route=>{
    const response=await route.fetch(), inventory=await response.json();
    await route.fulfill({response,json:{...inventory,changeHistory:presentationEvents}});
  });
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>switchTab('audit'));
  await page.locator('#tab-activity').click();
  await page.getByLabel('Area',{exact:true}).selectOption('Racks');
  await page.getByLabel('Action',{exact:true}).selectOption('Updated');
  assert.equal(await rows.filter({visible:true}).count(),4);
  await page.getByLabel('Search actor, record or event').fill('Rack Accessory Moved');
  assert.equal(await rows.filter({visible:true}).count(),3);
  await page.getByLabel('Search actor, record or event').fill('acc-archive');
  const legacyMove=rows.filter({visible:true});
  assert.equal(await legacyMove.count(),1);
  assert.match(await legacyMove.innerText(),/Rack Accessory Moved[\s\S]*Historical name not recorded/);
  assert.doesNotMatch(await legacyMove.innerText(),/acc-archive/);
  await legacyMove.getByRole('button',{name:'View Details'}).click();
  await page.getByRole('dialog',{name:'Rack Accessory Moved'}).waitFor();
  assert.match(await page.getByRole('dialog').innerText(),/Start U[\s\S]*13[\s\S]*6/);
  await page.getByRole('dialog').getByText('Technical Details',{exact:true}).click();
  assert.ok(await page.getByRole('dialog').getByText('acc-archive',{exact:true}).first().isVisible());
  await page.keyboard.press('Escape');
  await page.locator('[data-action="audit-reset-filters"]').click();
  assert.match(await rows.filter({hasText:'Renamed Panel'}).innerText(),/Rack Accessory Updated/);
  assert.match(await rows.filter({hasText:'Vertical PDU'}).innerText(),/Rack Accessory Moved/);
  assert.match(await rows.filter({hasText:'Office Shelf'}).innerText(),/Rack Accessory Deleted[\s\S]*Office Shelf · Fictional Rack · U4 \(Front\)/);
  assert.doesNotMatch(await rows.filter({hasText:'Rack Shelf · U4'}).innerText(),/rack-archive/);
  assert.match(await rows.filter({hasText:'Staff Member Updated'}).innerText(),/Historical name not recorded/);
  assert.match(await rows.filter({hasText:'Installed Software'}).innerText(),/Installed Software/);
  assert.match(await rows.filter({hasText:'192.0.2.0\/27'}).innerText(),/Created 1 subnet:/);
  for(const [search,expected,forbidden] of [
    ['Staff Member Updated',/Active[\s\S]*Left Company/,/fictional-staff-reference/],
    ['IT Assets',/Disabled[\s\S]*Enabled/,null],
    ['Workshop laptop',/Equipment allocated\./,/private-reference-for-test/],
    ['Stock movement recorded',/Stock movement recorded\./,null]
  ]){
    const candidate=search==='Stock movement recorded'?rows.filter({hasText:'IT Assets Issued'}):
      search==='IT Assets'?rows.filter({hasText:'Optional feature setting changed'}):rows.filter({hasText:search});
    await candidate.getByRole('button',{name:'View Details'}).click();
    const visible=await page.getByRole('dialog').innerText();
    assert.match(visible,expected);
    if(forbidden)assert.doesNotMatch(visible,forbidden);
    if(search==='Workshop laptop'){
      await page.getByRole('dialog').getByText('Technical Details',{exact:true}).click();
      assert.match(await page.getByRole('dialog').locator('details').innerText(),/05\/12\/2026/);
    }
    await page.keyboard.press('Escape');
  }
  const asset=rows.filter({hasText:'Office laptop'});
  assert.equal(await asset.locator('.time').innerText(),'31/12/2024 23:30:15');
  await asset.getByRole('button',{name:'View Details'}).click();
  assert.match(await page.getByRole('dialog').innerText(),/29\/02\/2024[\s\S]*05\/06\/2024[\s\S]*Null \(recorded\)[\s\S]*01\/01\/2025/);
  await page.keyboard.press('Escape');
  await rows.filter({hasText:'Excluded date 01/01/2025'}).getByRole('button',{name:'View Details'}).click();
  const calendarDetails=page.getByRole('dialog');
  // A reason that resembles an ISO date is still free text.
  assert.ok((await calendarDetails.innerText()).includes('2024-01-02'));
  assert.ok((await calendarDetails.innerText()).includes('31/12/2024 23:59:59.123456 UTC'));
  await calendarDetails.getByText('Technical Details',{exact:true}).click();
  assert.ok((await calendarDetails.innerText()).includes('Recorded fields: 01/01/2025'));
  await page.keyboard.press('Escape');
  await rows.filter({hasText:'Fictional Historical Device'}).getByRole('button',{name:'View Details'}).click();
  const placement=page.getByRole('dialog');
  assert.match(await placement.innerText(),/Type\s+Workstation PC\s+Server\s+Placement\s+Free Standing\s+Under A Desk\s+Side Rail\s+Left\s+Right/);
  await placement.getByText('Technical Details',{exact:true}).click();
  assert.match(await placement.locator('details').innerText(),/Type\s+Desktop\s+Server - Physical\s+Placement\s+Desktop\s+Under-Desk Mounted\s+Side Rail\s+left\s+right/);
  await page.keyboard.press('Escape');
  const values=await page.evaluate(()=>{
    const staffRow={kind:'Staff Member'};
    const source=(id,name)=>({roles:[{id,name}],sections:{Devices:{sources:[{roleId:id,level:'read'}]}}});
    const ambiguous=source(2,'One');
    ambiguous.roles.push({id:2,name:'Two'});
    return {
      status:[undefined,null,'',false,'unknown'].map(value=>auditReadableValue(value,['Active'],staffRow)),
      role:auditAccessDifferences(source(2,'Recorded Technician'),source(3,'Recorded Operator')).join(''),
      ambiguous:auditAccessDifferences(ambiguous,source(3,'Recorded Operator')).join(''),
      plural:auditEventReason({kind:'IPAM',action:'Created',reason:'Created 2 subnet(s): 192.0.2.0/27 – 192.0.2.32/27 · No single Address Block'})
    };
  });
  assert.deepEqual(values.status,['Not Recorded','Null (recorded)','Empty (recorded)','Left Company','unknown']);
  assert.match(values.role,/Recorded Technician: Read[\s\S]*Recorded Operator: Read/);
  assert.match(values.ambiguous,/Role Reference 2: Read/);
  assert.match(values.plural,/Created 2 subnets:/);
  await page.locator('#tab-assets').click();
  await page.getByLabel('Find A Record').fill('acc-named');
  assert.match(await page.locator('#asset-timeline').innerText(),/Rack Accessory Moved[\s\S]*Meeting Room Patch Panel/);
  const presentationDownload=page.waitForEvent('download');
  await page.locator('[data-action="export-audit"]').click();
  const presentationExport=JSON.parse(await fs.readFile(await (await presentationDownload).path(),'utf8'));
  assert.deepEqual(presentationExport.events,presentationEvents);
  await page.unroute('**/api/inventory/state');
  // Exercise real server events and the authorised download as well as legacy rendering.
  const current=await (await context.request.get(address+'/api/session')).json();
  const created=await context.request.post(address+'/api/users/create',{headers:{Origin:address,'X-CSRF-Token':current.csrf_token},
    data:{username:'Morgan.Reed',password:'Fictional target password'}});
  assert.equal(created.status(),200);
  const targetId=(await created.json()).id;
  const known=await context.request.post(address+'/api/login',{headers:{Origin:address},
    data:{username:' MORGAN.REED ',password:'untrusted-attempted-password'}});
  assert.equal(known.status(),401);
  const rejection=await context.request.post(address+'/api/login',{headers:{Origin:address},
    data:{username:'untrusted-attempted-name',password:'untrusted-attempted-password'}});
  assert.equal(rejection.status(),401);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>switchTab('audit'));
  await page.locator('#tab-activity').click();
  await page.getByLabel('Area',{exact:true}).selectOption('Security');
  await page.getByLabel('Action',{exact:true}).selectOption('Failed');
  assert.equal(await page.locator('#stat-actors').innerText(),'1');
  const failed=page.locator('#activity-results tr[data-audit-index]').filter({visible:true});
  assert.equal(await failed.count(),2);
  for(const [index,target] of ['Unknown account','Morgan.Reed'].entries()){
    await failed.nth(index).getByRole('button',{name:'View Details'}).click();
    const dialog=page.getByRole('dialog');
    assert.match(await dialog.innerText(),/Sign-in credentials rejected/);
    assert.match(await dialog.innerText(),/Result[\s\S]*Failed/);
    assert.match(await dialog.innerText(),/Performed By[\s\S]*Unauthenticated/);
    assert.ok(await dialog.getByText('Target Account',{exact:true}).isVisible());
    assert.ok(await dialog.getByText(target,{exact:true}).isVisible());
    await page.keyboard.press('Escape');
  }
  const liveDownload=page.waitForEvent('download');
  await page.locator('[data-action="export-audit"]').click();
  const liveExport=JSON.parse(await fs.readFile(await (await liveDownload).path(),'utf8'));
  assert.ok(liveExport.events.some(event=>event.authenticationObservation==='sign_in'));
  assert.ok(liveExport.events.some(event=>event.authenticationObservation==='sign_in_failed'));
  const failures=liveExport.events.filter(event=>event.authenticationObservation==='sign_in_failed');
  assert.deepEqual(failures.map(event=>event.changes[0].targetAccount),[{id:String(targetId),username:'Morgan.Reed'},null]);
  assert.ok(failures.every(event=>event.actor==='Unauthenticated'&&!Object.hasOwn(event,'actorId')));
  for(const privateValue of ['untrusted-attempted-name','untrusted-attempted-password',' MORGAN.REED ','127.0.0.1'])
    assert.ok(!JSON.stringify(liveExport.events).includes(privateValue));
  layout.finish();
}

async function checkRestrictedShelfRemoval({page, context, browser, address, tmp, python}) {
  const path = require('node:path');
  // Use the existing disposable server and genuine Rack-only session. The
  // current event comes from the writer; the other rows represent saved history.
  python([
    'import json, sqlite3, sys',
    'from backend.collection_saves import remove_linked_rack_shelf',
    'with sqlite3.connect(sys.argv[1]) as db:',
    '    shelf, = db.execute("SELECT record_json FROM inventory_rack_accessories WHERE id=?", ("shelf-a",)).fetchone()',
    '    revision, = db.execute("SELECT revision FROM inventory_devices WHERE id=?", ("shelf",)).fetchone()',
    '    remove_linked_rack_shelf(db, 1, "shelf-a", json.loads(shelf),',
    '                            [dict(deviceId="shelf", revision=revision, action="retire")])',
    '    for identity, label, subject, position, face, rack, reason in [',
    '        ("historical-shelf", "Former Workshop · Shelf U5 (Rear)", "Former Workshop · Shelf U5 (Rear)", 5, "rear", "workshop-reference", "Inventory saved"),',
    '        ("unnamed-shelf", "opaque-rack-reference · Shelf U6 (Front)", "opaque-rack-reference · Shelf U6 (Front)", 6, "front", "opaque-rack-reference", "Inventory saved"),',
    '        ("invalid-shelf", "Unproved Rack · Shelf U0 (Front)", "Unverified Shelf", None, None, "unverified-reference", "Inventory saved"),',
    '        ("other-writer", "Unproved Rack · Shelf U7 (Front)", "Other Shelf", None, None, "unverified-reference", "Different event"),',
    '    ]:',
    '        change = dict(kind="Rack", action="Deleted", label=label,',
    '                      fields=["rackShelfAccessoryId", "rackId", "startU", "face"],',
    '                      recordSubject=dict(kind="Rack Accessory", id=identity, name=subject),',
    '                      before=dict(startU=position, face=face, rackId=rack))',
    '        event = dict(at="2026-12-15T10:00:00Z", reason=reason, actor="owner", outcome="Succeeded", changes=[change])',
    '        db.execute("INSERT INTO inventory_change_history(record_json) VALUES(?)", (json.dumps(event),))'
  ].join('\n'), [path.join(tmp, 'inventory.sqlite3')]);
  const identities = JSON.parse(await fs.readFile(path.join(tmp, 'placement-sessions.json'), 'utf8'));
  const restrictedContext = await browser.newContext({ignoreHTTPSErrors:true});
  try {
    await restrictedContext.addCookies([{name:identities.cookie,value:identities.racks,url:address}]);
    await restrictedContext.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//, route=>route.abort());
    const restrictedPage = await restrictedContext.newPage();
    const authorisedHistory = async sessionContext => {
      const response=await sessionContext.request.get(address+'/api/inventory/history');
      assert.equal(response.status(),200);
      return (await response.json()).changeHistory;
    };
    const restrictedHistory = await authorisedHistory(restrictedContext);
    const adminHistory = await authorisedHistory(context);
    const cases = [
      ['shelf-a','Network Rack · Shelf U4 (Front)','Printer Shelf · U4 (Front)','Printer Shelf · Network Rack · U4 (Front)'],
      ['historical-shelf','Former Workshop · Shelf U5 (Rear)','Rack Shelf · U5 (Rear)','Rack Shelf · Former Workshop · U5 (Rear)'],
      ['unnamed-shelf','opaque-rack-reference · Shelf U6 (Front)','Rack Shelf · U6 (Front)','Rack Shelf · U6 (Front)'],
      ['invalid-shelf','Unproved Rack · Shelf U0 (Front)','Unverified Shelf','Unverified Shelf'],
      ['other-writer','Unproved Rack · Shelf U7 (Front)','Other Shelf','Other Shelf']
    ];
    for (const [readerPage,history,restricted] of [[restrictedPage,restrictedHistory,true],[page,adminHistory,false]]) {
      await readerPage.goto(address+'/inventory');
      await readerPage.locator('#app[aria-busy="false"]').waitFor();
      await readerPage.evaluate(()=>switchTab('audit'));
      await readerPage.locator('#tab-activity').click();
      await readerPage.getByLabel('Area',{exact:true}).selectOption('Racks');
      await readerPage.getByLabel('Action',{exact:true}).selectOption('Deleted');
      for (const [id,original,limitedLabel,adminLabel] of cases) {
        const recorded=history.flatMap(event=>event.changes).find(change=>change.recordSubject?.id===id&&change.action==='Deleted');
        assert.equal(recorded?.label,original);
        assert.equal(Object.hasOwn(recorded,'before'),!restricted);
        if(restricted)assert.equal(Object.hasOwn(recorded,'after'),false);
        await readerPage.getByLabel('Search actor, record or event').fill(id);
        const row = readerPage.locator('#activity-results tr[data-audit-index]').filter({visible:true});
        assert.equal(await row.count(),1);
        const expected = restricted?limitedLabel:adminLabel;
        assert.equal(await row.locator('.subject').innerText(),expected);
        await row.getByRole('button',{name:'View Details'}).click();
        const dialog = readerPage.getByRole('dialog',{name:'Rack Accessory Deleted'});
        assert.equal(await dialog.getByText(expected,{exact:true}).count(),1);
        await dialog.getByText('Technical Details',{exact:true}).click();
        assert.ok(await dialog.getByText(original,{exact:true}).isVisible());
        if(restricted)assert.equal(await dialog.getByRole('heading',{name:'Recorded Values',exact:true}).count(),0);
        await readerPage.keyboard.press('Escape');
      }
      await readerPage.locator('#tab-assets').click();
      await readerPage.getByLabel('Find A Record').fill('historical-shelf');
      assert.ok((await readerPage.locator('#asset-timeline').innerText()).includes(restricted?'Rack Shelf · U5 (Rear)':'Rack Shelf · Former Workshop · U5 (Rear)'));
      const download = readerPage.waitForEvent('download');
      await readerPage.locator('[data-action="export-audit"]').click();
      const exported = JSON.parse(await fs.readFile(await (await download).path(),'utf8'));
      assert.deepEqual(exported.events,history);
    }
  } finally {
    await restrictedContext.close();
  }
}

if (require.main === module) {
  run(checkAudit).then(()=>run(checkRestrictedShelfRemoval,{profile:'placement'}))
    .catch(error=>{console.error(error);process.exitCode=1;});
}

module.exports={checkAudit,checkRestrictedShelfRemoval};
