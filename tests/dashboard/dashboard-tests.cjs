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

async function checkNativeDashboard({page}) {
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
  assert.ok(await page.locator('#activity-filter').evaluate(control => control === document.activeElement));
  assert.equal(await page.locator('#activity-filter').inputValue(), 'devices');
  await page.getByRole('tab', {name: 'Activity & Alerts'}).focus();
  await page.keyboard.press('Home');
  await waitForDashboardTab(page, 'overview');
}

async function checkDashboard(session) {
  const {page, context, address} = session;
  const before = await state(page);
  await checkNativeDashboard(session);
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
  const alert = page.locator('[data-action="open-alert"][data-ip="10.0.10.99"]');
  assert.match(await alert.innerText(), /references a missing device/);
  await page.locator('#alert-filter').selectOption('warning');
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
    data: {deviceId: 'visual-device-4'}});
  assert.equal(reservation.status(), 200, await reservation.text());
  const revision = (await reservation.json()).revision;
  const saved = await context.request.post(address + '/api/devices/edit/save', {headers,
    data: {deviceId: 'visual-device-4', revision, record: before.devices.find(item => item.id === 'visual-device-4'),
      lifecycle: {warrantyExpiry: '2020-01-01'}}});
  assert.equal(saved.status(), 200, await saved.text());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('dashboard'));
  await page.getByRole('tab', {name: 'Lifecycle', exact: true}).click();
  await waitForDashboardTab(page, 'lifecycle');
  await page.locator('#lifecycle-attention').selectOption('warranty-past');
  assert.match(await page.locator('[data-lifecycle-results]').innerText(), /Reception-PC/);
  await page.locator('#lifecycle-search').fill('absent name');
  assert.match(await page.locator('[data-lifecycle-results]').innerText(), /No Devices match/);
  await page.getByRole('button', {name: 'Clear Filters', exact: true}).click();
  // Wait for the results to update after the filters reset.
  await page.locator('[data-lifecycle-results]').getByText('Reception-PC', {exact: true}).waitFor();
  assert.equal(await page.locator('#lifecycle-search').inputValue(), '');
  assert.equal(await page.locator('#lifecycle-attention').inputValue(), 'all');
  assert.match(await page.locator('[data-lifecycle-results]').innerText(), /Reception-PC/);
  for (const width of [390, 1440]) {
    await page.setViewportSize({width, height: 900});
    await page.evaluate(() => switchTab('dashboard'));
    assert.ok(await page.getByRole('tab', {name: 'Overview', exact: true}).isVisible());
    assert.ok(await page.locator('#main-content footer.footer').isVisible());
    assert.equal(await page.locator('.dashboard-tabs [aria-selected="true"]').count(), 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }
}

module.exports.runNative = () => run(checkNativeDashboard);

// Temporary #521 comparison: omit only the exact shared tab/footer copies.
async function compareActiveTabsAndFooters({page, context, address}) {
  const identity = await (await context.request.get(address + '/api/session')).json();
  const enabled = await context.request.post(address + '/api/settings/features', {
    headers: {Origin: address, 'X-CSRF-Token': identity.csrf_token},
    data: {feature: 'suppliers', enabled: true}});
  assert.equal(enabled.status(), 200, await enabled.text());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();

  const results = [];
  async function compare(label, sources) {
    const result = await page.evaluate(({sources}) => {
      const active = document.getElementById('interface-page-style');
      const original = active.textContent;
      const shared = [...document.styleSheets].find(sheet => sheet.href?.endsWith('/interface/styles/shared.css'));
      const selector = /^(?:\.footer|\.subnav(?: button(?: svg|\.active)?)?)$/;
      function collect(sheet, conditions = []) {
        const found = [];
        for (const rule of sheet.cssRules) {
          if (rule.type === CSSRule.MEDIA_RULE) {
            found.push(...collect(rule, [...conditions, rule.conditionText]));
          } else if (rule.selectorText && selector.test(rule.selectorText)) {
            found.push({rule, sheet, conditions, key: JSON.stringify([conditions, rule.cssText])});
          }
        }
        return found;
      }
      const reference = collect(shared);
      if (reference.length !== 11) throw Error('Unexpected shared tab/footer rule count');
      const expected = sources.flatMap(source => reference
        .filter(item => !['devices','device-inventory','device-management'].includes(source) || item.rule.selectorText !== '.footer')
        .map(item => ({source, key:item.key})));
      function candidates() {
        const matches = collect(active.sheet);
        if (JSON.stringify(matches.map(item=>item.key)) !== JSON.stringify(expected.map(item=>item.key))) {
          throw Error('Unexpected tab/footer sequence for ' + sources.join(', ') + ': ' + matches.length);
        }
        return matches.map((item,index)=>({...item,source:expected[index].source}));
      }
      const matches = candidates();
      const hooks = [...document.querySelectorAll('.subnav,.footer')];
      const visibleHooks = hooks.filter(element=>element.getClientRects().length);
      const exercised = matches.filter(item => item.conditions.every(condition=>matchMedia(condition).matches) &&
        [...document.querySelectorAll(item.rule.selectorText)].some(element=>element.getClientRects().length))
        .map(item=>({source:item.source,key:item.key}));
      const elements = [...document.querySelectorAll('html,body,#app *,#modal-container *')];
      const styled = new Set();
      for (const hook of hooks) {
        styled.add(hook);
        hook.querySelectorAll('*').forEach(element=>styled.add(element));
        for (let ancestor=hook.parentElement;ancestor;ancestor=ancestor.parentElement) styled.add(ancestor);
      }
      function snapshot() {
        document.documentElement.getBoundingClientRect();
        for (const animation of document.getAnimations()) {
          if (animation.playbackRate && Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
        }
        return elements.map(element => {
          const rect=element.getBoundingClientRect(), style=getComputedStyle(element);
          const geometry=[rect.x,rect.y,rect.width,rect.height,element.scrollWidth,element.scrollHeight,
            element.scrollLeft,element.scrollTop,style.display,style.visibility];
          if (!styled.has(element) || !element.getClientRects().length) return geometry;
          const pseudo=['::before','::after'].map(name=>{
            const value=getComputedStyle(element,name);
            return value.content==='none'||value.content==='normal' ? value.content :
              Array.from(value,key=>value.getPropertyValue(key));
          });
          return [geometry,Array.from(style,key=>style.getPropertyValue(key)),pseudo];
        });
      }
      function differences(before,after) {
        const changed=[];
        for (let index=0;index<before.length;index++) {
          if (JSON.stringify(before[index])!==JSON.stringify(after[index])) {
            const element=elements[index];
            changed.push(element.tagName+'#'+element.id+'.'+(element.getAttribute('class')||'').slice(0,90));
          }
        }
        return {changed:changed.length,examples:changed.slice(0,5)};
      }
      function omit(predicate) {
        const before=snapshot();
        let result;
        try {
          const selected=candidates().filter(predicate);
          for (const item of selected.reverse()) item.sheet.deleteRule([...item.sheet.cssRules].indexOf(item.rule));
          result={removed:selected.length,...differences(before,snapshot())};
        } finally {
          active.textContent=original;
        }
        return {...result,restoration:differences(before,snapshot())};
      }
      const focus=document.activeElement?.matches('.subnav button:focus-visible')||false;
      const hover=!!document.querySelector('.subnav button:hover');
      const all=omit(()=>true);
      const groups={};
      // Isolate the component groups only if the complete omission differs.
      if (all.changed || all.restoration.changed) {
        for (const source of sources) for (const family of ['tabs','footer']) {
          const name=source+'/'+family;
          if (matches.some(item=>item.source===source && (item.rule.selectorText==='.footer')===(family==='footer')))
            groups[name]=omit(item=>item.source===source && (item.rule.selectorText==='.footer')===(family==='footer'));
        }
      }
      return {all,groups,exercised,hooks:hooks.length,visibleHooks:visibleHooks.length,
        focus,hover};
    }, {sources});
    results.push({label,sources,...result});
    console.log('Tab/footer comparison '+JSON.stringify({label,...result}));
  }

  const views = [
    ['dashboard','dashboard',null,['dashboard']],
    ['account','account','overview',['my-account']],
    ['settings','settings','data',['settings']],
    ['support-settings','settings','service-desk',['settings']],
    ['device-overview','devices','overview',['devices']],
    ['device-inventory','devices','inventory',['device-inventory']],
    ['device-catalogue','devices','manufacturers',['device-management']],
    ['purchasing','purchasing',null,['dashboard','device-inventory']],
    ['suppliers','suppliers',null,['device-inventory']],
    ['service-desk','service-desk',null,['device-inventory']],
    ['my-tickets','my-tickets',null,['device-inventory']],
    ['equipment','equipment',null,['device-inventory']]
  ];
  // Browser #885 completed the Dashboard, My Account and ordinary Settings comparisons.
  // Resume at nested Settings; repeat its incomplete view only.
  const remainingViews = views.slice(3);
  async function waitForView(name) {
    if(name==='support-settings') await page.locator('[data-support-settings]').waitFor({state:'visible'});
    if(name==='purchasing') await page.locator('.purchasing-dashboard').waitFor();
    if(name==='suppliers') await page.locator('#supplier-result-count').waitFor();
    if(['service-desk','my-tickets'].includes(name)) await page.locator('[data-ticket-rows] tr').first().waitFor();
    if(name==='equipment') await page.locator('#my-equipment-search:enabled').waitFor();
  }
  for (const [name,tab,section,sources] of remainingViews) {
    await page.evaluate(({tab,section})=>{
      if(tab==='devices')activeDeviceDetailsTab=section;
      if(tab==='account')activeAccountSection=section;
      if(tab==='settings')activeSettingsTab=section;
      switchTab(tab);
    },{tab,section});
    await page.waitForFunction(tab=>document.getElementById('main-content').dataset.renderedTab===tab,tab);
    await waitForView(name);
    const composed=['purchasing','suppliers','service-desk','my-tickets','equipment'].includes(name);
    const widths=composed?[1440,390]:name==='support-settings'?[1440,721,720,521,520,390]:[1440,721,720,390];
    for(const width of widths) for(const theme of ['light','dark']) {
      await page.setViewportSize({width,height:900});
      await page.evaluate(theme=>caffootSetTheme(theme),theme);
      // Theme changes render a fresh page; wait for asynchronous content again.
      await waitForView(name);
      const label=name+' '+width+' '+theme;
      await page.mouse.move(0,0);
      await page.evaluate(()=>document.activeElement?.blur());
      await compare(label+' rest',sources);
      const strips=page.locator('#main-content .subnav:visible');
      if(!composed) assert.equal(await strips.count(),name==='support-settings'?2:1,label);
      for(let index=0;index<await strips.count();index++) {
        const strip=strips.nth(index);
        const selected=strip.locator('button[aria-selected="true"]:visible').first();
        const other=strip.locator('button[aria-selected="false"]:visible').first();
        await page.keyboard.press('Tab');
        await other.focus();
        assert.ok(await other.evaluate(button=>button.matches(':focus-visible')),label+' keyboard focus');
        await selected.hover();
        await compare(label+' strip '+index+' focus/hover',sources);
        assert.ok(results.at(-1).focus && results.at(-1).hover,label+' interaction coverage');
      }
    }
  }
  for(const [name] of remainingViews) {
    const entries=results.filter(item=>item.label.startsWith(name+' '));
    console.log('Tab/footer summary '+JSON.stringify({name,states:entries.length,
      differences:entries.filter(item=>item.all.changed||item.all.restoration.changed).map(item=>item.label),
      visibleHooks:Math.max(...entries.map(item=>item.visibleHooks)),
      exercised:[...new Set(entries.flatMap(item=>item.exercised.map(rule=>JSON.stringify(rule))))].map(JSON.parse)}));
  }
}

if (require.main === module) run(async session => {
  await checkDashboard(session);
  await compareActiveTabsAndFooters(session);
}).catch(error => {console.error(error); process.exitCode = 1;});
