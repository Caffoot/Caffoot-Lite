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
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }
}

// Temporary #521 comparison: change only the active CSS in the disposable browser,
// record effective-style differences, and restore the original stylesheet immediately.
async function compareSharedShellCss({page, context, address}) {
  const identity = await (await context.request.get(address + '/api/session')).json();
  const enabled = await context.request.post(address + '/api/settings/features', {
    headers: {Origin: address, 'X-CSRF-Token': identity.csrf_token},
    data: {feature: 'suppliers', enabled: true}});
  assert.equal(enabled.status(), 200, await enabled.text());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  const results = [];
  async function compare(label) {
    const result = await page.evaluate(label => {
      const active = document.getElementById('interface-page-style');
      const original = active.textContent;
      const shared = [...document.styleSheets].find(sheet => sheet.href?.endsWith('/interface/styles/shared.css'));
      const shell = /\.(account-hero|account-avatar|hero-right|account-panel|group-title|quick-action|subnav|footer|toast)(?![\w-])/;
      function collect(sheet, conditions = []) {
        const found = [];
        for (const rule of sheet.cssRules) {
          if (rule.type === CSSRule.MEDIA_RULE) {
            found.push(...collect(rule, [...conditions, rule.conditionText]));
          } else if (rule.selectorText === ':root' ||
                     (rule.type === CSSRule.KEYFRAMES_RULE && rule.name === 'fade') ||
                     (rule.selectorText && shell.test(rule.selectorText))) {
            found.push({rule, sheet, conditions, key: JSON.stringify([conditions, rule.cssText]),
              name: conditions.join(' / ') + ' | ' + (rule.selectorText || '@keyframes ' + rule.name)});
          }
        }
        return found;
      }
      const sharedRules = new Set(collect(shared).map(item => item.key));
      // Purchasing includes Dashboard followed by the composed Suppliers style.
      // Limit removal to Dashboard's own prefix; Device Inventory is outside scope.
      const purchasing = label.startsWith('purchasing ');
      const dashboard = new CSSStyleSheet();
      if (purchasing) {
        const prefix = interfaceStyles.get('dashboard');
        if (!original.startsWith(prefix + '\n')) throw Error('Unexpected Purchasing style composition');
        dashboard.replaceSync(prefix);
      }
      const allMatches = () => collect(active.sheet).filter(item => sharedRules.has(item.key));
      const candidates = () => purchasing
        ? allMatches().slice(0, collect(dashboard).filter(item => sharedRules.has(item.key)).length)
        : allMatches();
      const matches = candidates();
      if (matches.length !== 40) throw Error('Expected 40 exact shared rules, found ' + matches.length);
      if (purchasing && JSON.stringify(matches.map(item => item.key)) !==
          JSON.stringify(collect(dashboard).filter(item => sharedRules.has(item.key)).map(item => item.key))) {
        throw Error('Purchasing Dashboard prefix does not match the candidate rules');
      }
      const exercised = matches.map((item,index) => ({...item,index})).filter(item => {
        if (!item.conditions.every(condition => matchMedia(condition).matches)) return false;
        if (item.rule.type === CSSRule.KEYFRAMES_RULE) return true;
        return [...document.querySelectorAll(item.rule.selectorText)].some(element => element.getClientRects().length);
      }).map(item => item.index + ': ' + item.name);
      const rootTokens = Array.from(shared.cssRules[0].style);
      const elements = [...document.querySelectorAll('html,body,#app *,#modal-container *,#toast,#toast *')];
      function snapshot() {
        // Finish finite transitions and animations before comparing settled appearance.
        document.documentElement.getBoundingClientRect();
        for (const animation of document.getAnimations()) {
          if (animation.playbackRate && Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
        }
        const root = getComputedStyle(document.documentElement);
        return [rootTokens.map(name => root.getPropertyValue(name)), ...elements.map(element => {
          const rect = element.getBoundingClientRect(), style = getComputedStyle(element);
          const dimensions = [rect.x,rect.y,rect.width,rect.height,element.scrollWidth,element.scrollHeight];
          if (!element.getClientRects().length) return [dimensions,style.display,style.visibility];
          const pseudo = ['::before','::after'].map(name => {
            const value = getComputedStyle(element,name);
            return value.content === 'none' || value.content === 'normal' ? value.content :
              Array.from(value, key => value.getPropertyValue(key));
          });
          return [dimensions,Array.from(style, key => style.getPropertyValue(key)),pseudo];
        })];
      }
      const baseline = snapshot();
      function omit(predicate) {
        try {
          const selected = candidates().filter(predicate);
          for (const item of selected.reverse()) {
            item.sheet.deleteRule([...item.sheet.cssRules].indexOf(item.rule));
          }
          const after = snapshot();
          const changed = [];
          for (let index = 0; index < baseline.length; index++) {
            if (JSON.stringify(baseline[index]) !== JSON.stringify(after[index])) {
              const element = elements[index-1];
              changed.push(element ? element.tagName + '#' + element.id + '.' +
                (element.getAttribute('class') || '').slice(0,90) : 'root tokens');
            }
          }
          return {removed:selected.length,changed:changed.length,examples:changed.slice(0,4)};
        } finally {
          active.textContent = original;
          snapshot();
        }
      }
      const tokensAndFade = omit(item => item.rule.selectorText === ':root' ||
        item.rule.type === CSSRule.KEYFRAMES_RULE);
      const shellRules = omit(item => item.rule.selectorText && shell.test(item.rule.selectorText));
      // If the shell is not equivalent as a whole, do not presume that its individual rules are safe.
      return {tokensAndFade,shellRules,exercised:[...new Set(exercised)]};
    }, label);
    results.push({label,...result});
    console.log('CSS pilot ' + JSON.stringify({label,tokensAndFade:result.tokensAndFade,shellRules:result.shellRules,exercised:result.exercised}));
  }
  for (const tab of ['dashboard','devices','ipam','racks','settings','purchasing']) {
    await page.evaluate(tab => {
      if (tab === 'devices') activeDeviceDetailsTab = 'overview';
      switchTab(tab);
    }, tab);
    await page.waitForFunction(tab => document.getElementById('main-content').dataset.renderedTab === tab, tab);
    if (tab === 'purchasing') await page.locator('.purchasing-dashboard').waitFor();
    for (const width of [1440,721,720,390]) for (const theme of ['light','dark']) {
      await page.setViewportSize({width,height:900});
      await page.evaluate(theme => caffootSetTheme(theme), theme);
      const control = page.locator('#main-content [role="tab"]:visible, #main-content button:visible').first();
      if (await control.count()) {
        await control.focus();
        await page.keyboard.press('Tab');
      }
      if (width === 1440 || width === 390) await page.evaluate(() => showToast('Fictional CSS comparison'));
      await compare(tab + ' ' + width + ' ' + theme);
      if (width === 1440 || width === 390) {
        if (['devices','ipam','racks'].includes(tab)) {
          await page.evaluate(tab => {
            if (tab === 'devices') openDeviceModal();
            else if (tab === 'ipam') openSubnetModal();
            else openRackModal();
          }, tab);
          await page.locator('#modal-container').waitFor({state:'visible'});
          await compare(tab + ' modal ' + width + ' ' + theme);
          await page.evaluate(() => closeModal(true));
          await page.locator('#modal-container').waitFor({state:'hidden'});
        }
      }
    }
  }
  for (const tab of ['dashboard','devices','ipam','racks','settings','purchasing']) {
    const entries = results.filter(item => item.label.startsWith(tab + ' '));
    console.log('CSS pilot summary ' + JSON.stringify({tab,states:entries.length,
      tokensAndFadeDifferences:entries.filter(item=>item.tokensAndFade.changed).map(item=>item.label),
      shellDifferences:entries.filter(item=>item.shellRules.changed).map(item=>item.label),
      exercised:[...new Set(entries.flatMap(item=>item.exercised))]}));
  }
}

module.exports.runNative = () => run(checkNativeDashboard);
if (require.main === module) run(async session => {
  await checkDashboard(session);
  await compareSharedShellCss(session);
}).catch(error => {console.error(error); process.exitCode = 1;});
