// Dashboard figures and reports are generated in the browser from authorised inventory.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {run, state} = require('../fixtures/browser-session.cjs');

// Dashboard navigation refreshes inventory before selecting and focusing a tab.
async function waitForDashboardTab(page, id) {
  await page.waitForFunction(id => {
    const tab = document.getElementById('dashboard-tab-' + id);
    return tab?.getAttribute('aria-selected') === 'true' && tab === document.activeElement;
  }, id);
}

async function checkNativeDashboard({page},layout) {
  await page.evaluate(() => switchTab('dashboard'));
  const overview = page.getByRole('tab', {name: 'Overview', exact: true});
  await overview.focus();
  await page.keyboard.press('ArrowRight');
  await waitForDashboardTab(page, 'insights');
  assert.equal(await page.getByRole('tab', {name: 'Network Insights'}).getAttribute('aria-selected'), 'true');
  await page.keyboard.press('End');
  await waitForDashboardTab(page, 'activity');
  assert.equal(await page.getByRole('tab', {name: 'Activity & Alerts'}).getAttribute('aria-selected'), 'true');
  const activity = page.locator('#activity-filter');
  await activity.selectOption('devices');
  await layout?.measure(page,'activity');
  assert.ok(await page.locator('#activity-filter').evaluate(control => control === document.activeElement));
  assert.equal(await page.locator('#activity-filter').inputValue(), 'devices');
  await page.getByRole('tab', {name: 'Activity & Alerts'}).focus();
  await page.keyboard.press('Home');
  await waitForDashboardTab(page, 'overview');
}

async function checkDashboard(session) {
  const {layoutSuite}=require('../fixtures/ui-layout.cjs');
  const one={count:1}, action={count:1,title:true,reachable:true};
  const panel=(root,required,rules)=>({role:'administrator',root,required,
    source:'interface/screens/dashboard.html',rules:()=>rules});
  const filter=id=>panel('.db-filters:has(#'+id+')','#'+id,{'label':{count:1,title:true,contrast:true}});
  const lifecycle=panel('form.lifecycle-filters','#lifecycle-search',{
    '#lifecycle-attention':one,'#lifecycle-type':one,'[name="retired"]':one,
    'label':{count:4,title:true,direct:true},'[type="reset"]':action
  });
  const layout=layoutSuite({
    activity:filter('activity-filter'),critical:filter('alert-filter'),warning:filter('alert-filter'),
    lifecycle,empty:lifecycle,reset:lifecycle
  });
  const {page, context, address} = session;
  const before = await state(page);
  await checkNativeDashboard(session,layout);
  // The inset identifies the active horizontal tab. The sidebar keeps its blue fill and orange icon.
  const sidebar=page.locator('#sidebar .nav-item.current[data-tab="dashboard"]');
  for (const theme of ['dark','light']) {
    await page.evaluate(value=>caffootSetTheme(value),theme);
    await page.keyboard.press('Tab');
    await sidebar.focus();
    const selected=await sidebar.evaluate(button=>{
      const style=getComputedStyle(button);
      return [style.boxShadow,style.backgroundColor,getComputedStyle(button.querySelector('svg')).color,
        button.matches(':focus-visible'),style.outlineStyle,parseFloat(style.outlineWidth)];
    });
    assert.deepEqual(selected.slice(0,5),['none',theme==='dark'?'rgb(48, 70, 92)':'rgb(46, 70, 94)',
      'rgb(255, 161, 100)',true,'solid']);
    assert.ok(selected[5]>=2);
    const tab=page.getByRole('tab',{name:'Overview',exact:true,selected:true});
    assert.match(await tab.evaluate(button=>getComputedStyle(button).boxShadow),/0px 0px 0px 1px inset/);
  }
  await page.getByRole('tab',{name:'Network Insights',exact:true}).click();
  await page.getByRole('heading',{name:'Rack Capacity By Face',exact:true}).waitFor();
  const rackCard=page.locator('#dashboard-panel-insights .db-card').filter({has:page.getByRole('heading',{name:'Rack Capacity By Face',exact:true})});
  assert.equal(await rackCard.locator('[data-action="open-rack-details"]').count(),before.racks.length);
  assert.equal(await rackCard.locator('.db-rack-capacity-group .db-bar').count(),before.racks.length*2);
  assert.equal(await page.locator('.db-rack-details').count(),0);
  const rackOnly=await rackCard.evaluate(card=>{
    const root=document.createElement('div');
    root.innerHTML=filterDashboardReadAccess(card.outerHTML,{Devices:false,IPAM:false,Racks:true});
    return [root.querySelectorAll('[data-action="open-rack-details"]').length,root.querySelectorAll('.db-bar').length];
  });
  assert.deepEqual(rackOnly,[before.racks.length,0]);
  const noRacks=await rackCard.evaluate(card=>filterDashboardReadAccess(card.outerHTML,{Devices:true,IPAM:false,Racks:false}));
  assert.equal(noRacks,'');
  await rackCard.locator('[data-action="open-rack-details"]').last().click();
  await page.getByRole('tab',{name:'Rack View',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>selectedRackId),before.racks.at(-1).id);
  await page.evaluate(()=>{activeDashboardTab='overview';switchTab('dashboard');});

  // Render fictional snapshots without saving them. Both dashboard summaries must
  // agree with IPAM, including historical addresses that require review.
  const addressSummaries = await page.evaluate(() => {
    const original = appState;
    const subnet = {id:'dashboard-address-test',name:'Fictional Network',kind:'network',
      cidr:'192.0.2.0/28',gateway:'192.0.2.1',
      dhcpPool:{mode:'custom',from:'192.0.2.2',to:'192.0.2.5'}};
    const capture = (subnets,ipAllocations) => {
      appState = {...original,devices:[],subnets,ipAllocations};
      const root = document.createElement('div');
      root.innerHTML = renderDashboardHTML();
      const rows = [...root.querySelectorAll('.db-ipam-legend')].map(legend =>
        Object.fromEntries([...legend.children].map(row =>
          [row.querySelector('span:nth-child(2)').textContent,Number(row.querySelector('strong').textContent)])));
      const percent = root.querySelector('.db-insights-4 [data-dashboard-sections="IPAM"] .db-stat-number')?.textContent;
      const review = [...root.querySelectorAll('.db-card[data-dashboard-sections="IPAM"] .db-muted')]
        .filter(note=>note.textContent.startsWith('Addresses Requiring Review:')).map(note=>note.textContent);
      const restricted = document.createElement('div');
      restricted.innerHTML = filterDashboardReadAccess(root.innerHTML,{Devices:true,IPAM:false,Racks:true});
      return {rows,percent,review,restricted:restricted.querySelectorAll('.db-ipam-legend').length};
    };
    try {
      const mixed = capture([subnet],{
        '192.0.2.2':{status:'Assigned',staticInDhcpPoolConfirmed:true},
        '192.0.2.3':{status:'DHCP Reservation'},
        '192.0.2.5':{status:'Historical status'},
        '192.0.2.6':{status:'Reserved'}
      });
      const {dhcpPool,...ordinary} = subnet;
      const noPool = capture([ordinary],{'192.0.2.2':{status:'Assigned'}});
      const unsupported = capture([{...ordinary,cidr:'192.0.2.0/31',gateway:''}],{});
      const empty = capture([],{});
      return {mixed,noPool,unsupported,empty};
    } finally {appState = original;}
  });
  const checkSummary = (result,counts,percent,reviewCount) => {
    assert.deepEqual(result.rows,[counts,counts]);
    assert.equal(result.percent,percent);
    assert.equal(result.restricted,0);
    assert.equal(result.review.length,reviewCount);
    for(const note of result.review) assert.match(note,/Addresses Requiring Review: 1\./);
  };
  checkSummary(addressSummaries.mixed,{'Static Address':1,Reserved:2,'DHCP Pool':1,'DHCP Reservation':1,Available:8},'29%',2);
  checkSummary(addressSummaries.noPool,{'Static Address':1,Reserved:1,'DHCP Pool':0,'DHCP Reservation':0,Available:12},'14%',0);
  const zeroCounts = {'Static Address':0,Reserved:0,'DHCP Pool':0,'DHCP Reservation':0,Available:0};
  checkSummary(addressSummaries.unsupported,zeroCounts,'0%',0);
  checkSummary(addressSummaries.empty,zeroCounts,'0%',0);
  assert.deepEqual(await state(page),before);
  for (const [name, count] of [['Devices', 6], ['Subnets', 3], ['Racks', 3]]) {
    assert.ok(await page.getByRole('button', {name: `${name}: ${count}. Open section`, exact: true}).isVisible());
  }
  const reports = await page.evaluate(() => buildInventoryReportData());
  assert.equal(reports.devices.length, 6);
  assert.equal(reports.racks[0].front, 3);
  assert.equal(reports.racks[0].rear, 0);
  assert.equal(reports.subnets[0].capacity, 254);
  assert.equal(reports.subnets[0].assigned, 4);
  // The gateway address is reserved even without a separate allocation record.
  assert.equal(reports.subnets[0].reserved, 1);
  assert.equal(reports.subnets[0].available, 249);
  // The report writer must protect spreadsheets from executable formula cells.
  const cells = await page.evaluate(() => ['=SUM(A1)', ' +1', '-1', '@command', 'Quote " and comma,']
    .map(value => escapeCsvCellAndNeutraliseSpreadsheetFormula(value)));
  assert.deepEqual(cells, ['"\'=SUM(A1)"', '"\' +1"', '"\'-1"', '"\'@command"', '"Quote "" and comma,"']);
  await page.getByRole('tab', {name: 'Activity & Alerts'}).click();
  await waitForDashboardTab(page, 'activity');
  for (const [kind, heading] of [['devices', 'Hostname'], ['subnets', 'Name'], ['racks', 'Rack']]) {
    const pending = page.waitForEvent('download');
    await page.locator(`[data-action="export-selected-inventory-csv"][data-report="${kind}"]`).click();
    const download = await pending;
    assert.match(download.suggestedFilename(), new RegExp(`^caffoot_lite_${kind}_.*\\.csv$`));
    const csv = await fs.readFile(await download.path(), 'utf8');
    assert.ok(csv.includes(`"${heading}"`));
    assert.equal(csv.split('\r\n').length, kind === 'devices' ? 7 : 4);
  }
  await page.getByRole('button', {name: 'Network Reports', exact: true}).click();
  assert.match(await page.locator('#modal-container').innerText(), /Network Reports/);
  assert.equal(await page.locator('#modal-container .subnav, #modal-container .footer').count(), 0);
  assert.equal(await page.locator('#main-content .group-title, #modal-container .group-title, #modal-container .section-heading').count(), 0);
  await page.locator('#modal-container [data-action="close-modal"]').click();
  // These are display-only checks: switching tabs and exporting cannot alter saved data.
  assert.deepEqual(await state(page), before);
  const restricted = await page.evaluate(() => {
    const root = document.createElement('div');
    root.innerHTML = filterDashboardReadAccess(renderDashboardHTML(), {Devices: false, IPAM: true, Racks: false});
    return {text: root.textContent, actions: [...root.querySelectorAll('[data-action]')].map(item => item.dataset.action)};
  });
  assert.ok(!restricted.actions.includes('tab-devices'));
  assert.ok(!restricted.actions.includes('tab-racks'));
  assert.ok(!restricted.text.includes('Reception-PC'));
  // An orphaned allocation produces a critical warning and opens its address editor.
  // Inject a display-only inconsistent snapshot, never an invalid database write.
  await page.evaluate(() => {
    appState.ipAllocations['10.0.10.99'] = {status: 'Assigned', deviceId: 'missing-device'};
    renderContent();
  });
  await page.locator('#alert-filter').selectOption('critical');
  await layout.measure(page,'critical');
  const alert = page.locator('[data-action="open-alert"][data-ip="10.0.10.99"]');
  assert.match(await alert.innerText(), /references a missing device/);
  await page.locator('#alert-filter').selectOption('warning');
  await layout.measure(page,'warning');
  assert.equal(await alert.count(), 0);
  await page.locator('#alert-filter').selectOption('critical');
  await alert.click();
  const editor = page.locator('form[data-form-action="ip"]');
  await editor.waitFor();
  assert.match(await page.locator('#modal-content').innerText(), /10\.0\.10\.99/);
  // Navigation refreshes the saved inventory, removing the fictional allocation.
  assert.equal(await page.locator('#ip-status').inputValue(), 'Available');
  await page.evaluate(() => {closeModal(true); openIpModal('10.0.10.20');});
  await editor.waitFor();
  // A real Device-owned address must retain its assignment; only notes are editable.
  assert.match(await editor.innerText(), /Hypervisor-01/);
  assert.equal(await page.locator('#ip-status').inputValue(), 'Assigned');
  assert.ok(await page.locator('#ip-status').isDisabled());
  assert.ok(await page.locator('#ip-hostname').isDisabled());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.deepEqual(await state(page), before);
  // Lifecycle has its own rendered filter controls once the organisation enables it.
  const identity = await (await context.request.get(address + '/api/session')).json();
  const headers = {Origin: address, 'X-CSRF-Token': identity.csrf_token};
  const enabled = await context.request.post(address + '/api/settings/features', {headers,
    data: {feature: 'equipment_lifecycle', enabled: true}});
  assert.equal(enabled.status(), 200, await enabled.text());
  const reservation = await context.request.post(address + '/api/devices/edit/start', {headers,
    data: {deviceId: 'visual-device-4',reservationVersion:1}});
  assert.equal(reservation.status(), 200, await reservation.text());
  const {revision,reservationId} = await reservation.json();
  const saved = await context.request.post(address + '/api/devices/edit/save', {headers,
    data: {deviceId: 'visual-device-4', revision, reservationId, record: before.devices.find(item => item.id === 'visual-device-4'),
      lifecycle: {warrantyExpiry: '2020-01-01'}}});
  assert.equal(saved.status(), 200, await saved.text());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('dashboard'));
  await page.getByRole('tab', {name: 'Lifecycle', exact: true}).click();
  await waitForDashboardTab(page, 'lifecycle');
  await page.locator('#lifecycle-attention').selectOption('warranty-past');
  await layout.measure(page,'lifecycle');
  assert.match(await page.locator('[data-lifecycle-results]').innerText(), /Reception-PC/);
  await page.locator('#lifecycle-search').fill('absent name');
  assert.match(await page.locator('[data-lifecycle-results]').innerText(), /No Devices match/);
  await layout.measure(page,'empty');
  await page.getByRole('button', {name: 'Clear Filters', exact: true}).click();
  // Wait for the results to update after the filters reset.
  await page.locator('[data-lifecycle-results]').getByText('Reception-PC', {exact: true}).waitFor();
  assert.equal(await page.locator('#lifecycle-search').inputValue(), '');
  assert.equal(await page.locator('#lifecycle-attention').inputValue(), 'all');
  await layout.measure(page,'reset');
  assert.match(await page.locator('[data-lifecycle-results]').innerText(), /Reception-PC/);
  for (const width of [390, 1440]) {
    await page.setViewportSize({width, height: 900});
    await page.evaluate(() => switchTab('dashboard'));
    assert.ok(await page.getByRole('tab', {name: 'Overview', exact: true}).isVisible());
    // Current quick actions use the shared buttons, not the retired card styles.
    await page.getByRole('tab', {name: 'Overview', exact: true}).click();
    await waitForDashboardTab(page, 'overview');
    for (const [name, variant] of [['Add Device', 'btn-primary'], ['Add Rack', 'btn-outline'], ['Open IPAM', 'btn-outline']]) {
      const action = page.locator('.db-actionrow').getByRole('button', {name, exact: true});
      assert.ok(await action.isVisible());
      assert.ok(await action.evaluate((el, variant) => el.classList.contains('btn') && el.classList.contains(variant), variant));
    }
    assert.equal(await page.locator('.quick-action, .action-title, .action-description').count(), 0);
    assert.equal(await page.locator('.hero-tags, .hero-tag, .future-grid, .future-card, .future-label, .future-icon').count(), 0);
    assert.equal(await page.locator('.preview-entry, .accent-line, .personal-demo-note, .sample-note, .bigmetric, .grid-compact, .muted-bullet, .account-inline, .email-top, .email-grid, .cmd, .import-flow, .mini-step, .statusline, .foot-note, .field-title, .toggle-row, .swatch-main, .swatch-line').count(), 0);
    assert.equal(await page.locator('.identity, .version, .copy, .arrow, .notice, .caption').count(), 0);
    assert.ok(await page.locator('#main-content footer.footer').isVisible());
    // The universal account entry replaces the historical sidebar identity.
    const account = page.getByRole('button', {name: 'Open My Account', exact: true});
    assert.ok(await account.isVisible());
    assert.deepEqual(await account.locator('.header-account-photo').evaluate(el => [el.offsetWidth, el.offsetHeight]), [32, 32]);
    assert.equal(await account.locator('.header-account-text').isVisible(), width > 720);
    assert.equal(await page.locator('.account-hero, .account-avatar, .hero-right, .hero-small, .hero-strong, .avatar, .topavatar, .account-link, .identity-text').count(), 0);
    assert.equal(await page.locator('.dashboard-tabs [aria-selected="true"]').count(), 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }
  await page.getByRole('tab', {name: 'Activity & Alerts'}).click();
  await waitForDashboardTab(page, 'activity');
  const beforeWarning = await state(page);
  // A missing Device allocation produces the ordinary linked-inventory warning.
  await page.evaluate(() => { delete appState.ipAllocations['10.0.10.20']; renderContent(); });
  const warning = page.locator('.db-alert-action[data-device-id="visual-device-0"]');
  const priorWarningViewport=page.viewportSize();
  for (const width of [1440,390,320]) for (const theme of ['light','dark']) {
    await page.setViewportSize({width,height:width===1440?950:844});
    await page.evaluate(value=>caffootSetTheme(value),theme);
    await page.locator('#alert-filter').selectOption('warning');
    assert.match(await warning.innerText(),/not linked correctly in IPAM\s+Open Related Inventory Section\s+Warning/);
    assert.equal(await warning.getAttribute('data-destination'),'devices');
    assert.match(await warning.getAttribute('aria-label'),/Warning: Hypervisor-01 is not linked correctly in IPAM/);
    const row=await warning.evaluate(button=>{
      const [title,hint,badge]=['strong','.db-muted','.db-badge'].map(selector=>button.querySelector(selector).getBoundingClientRect());
      const bounds=button.getBoundingClientRect();
      return {copyGap:hint.top-title.bottom,badgeGap:badge.left-Math.max(title.right,hint.right),
        contained:badge.right<bounds.right&&hint.bottom<bounds.bottom,overflow:button.scrollWidth>button.clientWidth};
    });
    assert.ok(row.copyGap>=3 && row.badgeGap>=10 && row.contained && !row.overflow,JSON.stringify({width,theme,row}));
  }
  await page.setViewportSize(priorWarningViewport);
  await page.evaluate(()=>caffootSetTheme('light'));
  await warning.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('heading',{name:'Hypervisor-01',exact:true}).waitFor();
  assert.deepEqual(await state(page),beforeWarning);
  layout.finish();
}

async function checkActivityPublicLabels({page,context,address}) {
  const session=await(await context.request.get(address+'/api/session')).json();
  for(const feature of ['suppliers','equipment_lifecycle','it_assets']){
    const response=await context.request.post(address+'/api/settings/features',{headers:{Origin:address,'X-CSRF-Token':session.csrf_token},data:{feature,enabled:true}});
    assert.equal(response.status(),200,await response.text());
  }
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  const before=await state(page);
  await page.evaluate(()=>switchTab('dashboard'));
  await page.getByRole('tab',{name:'Activity & Alerts'}).click();await waitForDashboardTab(page,'activity');
  for(const label of ['Suppliers','Equipment Lifecycle','IT Assets'])assert.ok((await page.locator('.db-slimrow').allTextContents()).some(text=>text.includes('Updated Settings '+label)),label);
  assert.equal(await page.locator('.db-slimrow').filter({hasText:/it_assets|equipment_lifecycle/}).count(),0);
  await page.evaluate(()=>switchTab('audit'));
  for(const label of ['Suppliers','Equipment Lifecycle','IT Assets'])assert.ok((await page.locator('#main-content').innerText()).includes(label),label);
  assert.deepEqual(await state(page),before);
  console.log('Actual feature-setting audit events use recorded public names on Dashboard and Audit Trail; original stored history unchanged.');
}
module.exports.checkActivityPublicLabels=checkActivityPublicLabels;
module.exports.runNative = () => run(checkNativeDashboard);
if (require.main === module) run(checkDashboard).then(()=>run(checkActivityPublicLabels)).catch(error => {console.error(error); process.exitCode = 1;});
