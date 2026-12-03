// Independent platform boundaries and real saves using only the isolated fixture.
const assert=require('node:assert/strict');
async function verifyContextualCatalogue({page,context}){
 const checks=[],errors=[],hostSelectorObservations=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
 const check=label=>{checks.push(label);console.log('PASS: '+label);};
 const state=async()=> (await context.request.get('https://127.0.0.1:8080/api/inventory/state')).json();
 const load=async()=>{await page.goto('https://127.0.0.1:8080/inventory');await page.locator('#app[aria-busy=false]').waitFor();};
 const open=async(name)=>{await page.evaluate(name=>openDeviceModal(name?appState.devices.find(d=>d.name===name).id:null),name);await page.locator('#device-editor-form').waitFor({state:'visible'});};
 const close=async()=>{await page.evaluate(()=>closeModal(true));await page.waitForFunction(async()=>!Object.keys((await(await fetch('/api/inventory/state')).json()).deviceEditors||{}).length);};
 const tab=async key=>page.locator('#device-form-tab-'+key).click();
 const save=async()=>{await page.locator('.device-review-footer [type=submit]').click();try{await page.waitForFunction(()=>document.getElementById('modal-container').classList.contains('hidden'));}catch(error){console.log('SAVE FEEDBACK',await page.locator('[data-device-editor-feedback]').allTextContents(),await page.locator('input:invalid,select:invalid').evaluateAll(xs=>xs.map(x=>[x.id,x.validationMessage])));throw error;}};
 const names=async()=> (await page.locator('[data-review-choice-list=software] label').allTextContents()).map(name=>name.trim());
 const selectOS=async value=>{await tab('software');await page.locator('#platform-select').selectOption(value);};
 await load();
 const versions=await page.evaluate(()=>platformVersionOptionsByName);
 assert(versions['Ubuntu Server'].every(v=>v.endsWith(' LTS')));assert(versions.Ubuntu.includes('26.10'));assert(versions.Ubuntu.includes('24.04 LTS'));assert.equal(versions['pfSense CE'][0],'2.9.0');assert.equal(versions['pfSense Plus'][0],'26.07');assert.equal(versions['OPNsense Community'][0],'26.7');assert.equal(versions['OPNsense Business'][0],'26.10');assert(!versions.macOS.some(v=>v.startsWith('27')));assert(!versions['QNAP QTS'].includes('6.1'));assert(!versions['TrueNAS SCALE'].includes('27'));assert.deepEqual(versions['Microsoft Hyper-V'],['2025','2022','2019','2016','2012 R2','2012','2008 R2']);assert.equal(versions['Proxmox VE'][0],'9.2');assert.equal(versions['SUSE Linux Enterprise Server'][0],'16');assert.equal(versions['openSUSE Leap'][0],'16.0');assert.equal(versions.Unraid[0],'7.2');
 check('Independent edition/release boundaries: LTS, interim, Hyper-V/Proxmox and verified GA-only families');
 await open('Hypervisor-01');
 for(const product of ['Microsoft Hyper-V','Proxmox VE']){await page.locator('#host-platform-select').selectOption(product);const actual=await page.locator('#host-version-select option').evaluateAll(xs=>xs.map(x=>x.value).filter(x=>x&&x!=='__custom__'));const expected=versions[product];hostSelectorObservations.push({product,actual,expected,matches:JSON.stringify(actual)===JSON.stringify(expected)});}
 await close();console.log('Separately tracked host selector observations: '+JSON.stringify(hostSelectorObservations));

 await open();await page.locator('#dev-type').selectOption('Desktop');await selectOS('Windows');let choices=await names();assert(choices.includes('Notepad++'));assert(choices.includes('Microsoft 365 Apps'));assert(!choices.includes('BorgBackup'));
 await page.locator('input[data-device-detail-field=catalogSoftware_notepad]').check();await page.locator('#platform-select').selectOption('macOS');choices=await names();assert(!choices.includes('Notepad++'));assert(!choices.includes('WinSCP'));assert(!choices.includes('Microsoft Power BI Desktop'));assert(choices.includes('Microsoft 365 Apps'));assert(await page.locator('[data-retained-software] input[data-device-detail-field=catalogSoftware_notepad]').isChecked());await page.locator('#platform-select').selectOption('Ubuntu');choices=await names();assert(choices.includes('LibreOffice'));assert(!choices.includes('Microsoft 365 Apps'));assert(!choices.includes('Notepad++'));await close();
 check('Windows/macOS/Linux recommendations refresh without silently clearing the checked Windows-only selection');
 await open();await page.locator('#dev-type').selectOption('Firewall');await selectOS('pfSense CE');choices=await names();assert(choices.includes('pfBlockerNG'));assert(choices.includes('Snort'));assert(!choices.includes('pfSense'));assert(!choices.includes('IIS'));assert(!choices.includes('ACME Client'));await page.locator('#version-select').selectOption('2.9.0');await page.locator('#platform-select').selectOption('pfSense Plus');assert((await page.locator('#version-select option').evaluateAll(xs=>xs.map(x=>x.value))).includes('26.07'));assert(!(await page.locator('#version-select option').evaluateAll(xs=>xs.map(x=>x.value))).includes('2.9.0'));await page.locator('#platform-select').selectOption('OPNsense Community');choices=await names();assert(choices.includes('ACME Client'));assert(!choices.includes('pfBlockerNG'));assert(!choices.includes('Snort'));await page.locator('#platform-select').selectOption('OPNsense Business');assert((await page.locator('#version-select option').evaluateAll(xs=>xs.map(x=>x.value))).includes('26.10'));await close();
 check('pfSense and OPNsense editions keep distinct release trains and local package suggestions');
 await open();await page.locator('#dev-type').selectOption('Router');await selectOS('UniFi OS');choices=await names();assert(choices.includes('UniFi InnerSpace'));assert(choices.includes('UniFi Protect'));await tab('general');await page.locator('#dev-type').selectOption('Access Point');await selectOS('UniFi AP Firmware');choices=await names();assert(!choices.includes('UniFi Network'));assert(!choices.includes('UniFi InnerSpace'));assert(!choices.includes('TP-Link Omada Controller'));await tab('general');await page.locator('#dev-type').selectOption('Printer');await tab('software');choices=await names();assert(choices.includes('PaperCut embedded'));assert(!choices.some(v=>/Driver/.test(v)));await close();
 check('Actual console apps include InnerSpace; APs omit remote controllers; printers omit remote drivers');
 for(const [platform,yes,no]of [['Synology DSM','Hyper Backup','HBS 3'],['QNAP QuTS hero','HBS 3','Hyper Backup'],['TrueNAS SCALE','Plex','Hyper Backup'],['TrueNAS CORE',null,'Plex']]){await open();await page.locator('#dev-type').selectOption('NAS');await selectOS(platform);choices=await names();if(yes)assert(choices.includes(yes));assert(!choices.includes(no));assert(!choices.includes(platform));await close();}
 await open('App-VM-01');await selectOS('Windows Server');choices=await names();assert(choices.includes('IIS'));assert(!choices.includes('Podman'));await page.locator('#platform-select').selectOption('Ubuntu Server');choices=await names();assert(choices.includes('Podman'));assert(!choices.includes('IIS'));assert(choices.includes('UniFi Network'));await close();
 check('NAS model/platform groups and VM guest OS govern software; the host platform is not used');
 // Add hidden/archived/out-of-type/custom and old top-level flags via established record APIs.
 await page.evaluate(async()=>{appState.installedSoftware=[...(appState.installedSoftware||[]),{key:'customSoftware_archived_fixture',label:'Fictional archived utility',deviceTypes:['Printer'],archived:true},{key:'customSoftware_active_fixture',label:'Fictional active utility',deviceTypes:['Desktop']},{key:'catalogSoftware_tailscale',label:'Fictional renamed VPN',deviceTypes:['Desktop']}];if(!await nextSettingsBridge.save('installedSoftware'))throw Error('Fixture catalogue save');appState.softwareTypeExclusions={...(appState.softwareTypeExclusions||{}),'Tailscale':['Desktop']};if(!await nextSettingsBridge.save('softwareTypeExclusions'))throw Error('Fixture hide save');});
 await open();await page.locator('#dev-type').selectOption('Desktop');await page.locator('#dev-name').fill('Fictional retained catalogue desktop');await page.locator('#dev-mount-type').selectOption('Tabletop / Shelf Mounted');await page.locator('#dev-shelf-rack').selectOption('');await page.locator('#dev-location').selectOption('Unknown');await tab('networking');await page.locator('#dev-block').selectOption('__unassigned__');await page.locator('#dev-subnet').selectOption('net-0');await page.locator('#dev-ip').fill('10.0.10.222');await selectOS('Windows');await page.locator('#version-select').selectOption('__custom__');await page.locator('#platform-version').fill('Fictional historical beta');await page.locator('[data-review-choice-list=software] input[data-device-detail-field=catalogSoftware_notepad]').check();await save();
 await open('Fictional retained catalogue desktop');await page.evaluate(async()=>{const d=appState.devices.find(d=>d.name==='Fictional retained catalogue desktop'),snapshot=JSON.stringify(appState);Object.assign(d.typeDetails,{customSoftware_archived_fixture:true,customSoftware_active_fixture:true,catalogSoftware_tailscale:true,catalogSoftware_unknown_historical_tool:true,softwarePlatform:'macOS',fictionalMetadata:{keep:true}});d.MicrosoftOffice=true;if(!await nextDeviceBridge.save(snapshot,d.id))throw Error('Fixture device save');});await page.evaluate(()=>closeModal(true));
 await load();const original=(await state()).devices.find(d=>d.name==='Fictional retained catalogue desktop');await open(original.name);await tab('software');for(const key of ['customSoftware_archived_fixture','catalogSoftware_tailscale','catalogSoftware_notepad','catalogSoftware_unknown_historical_tool','MicrosoftOffice'])assert(await page.locator('[data-retained-software] input[data-device-detail-field="'+key+'"]').isChecked(),key);assert(await page.locator('[data-review-choice-list=software] input[data-device-detail-field=customSoftware_active_fixture]').isChecked());assert.equal(await page.locator('[data-review-choice-list=software] input[data-device-detail-field=catalogSoftware_tailscale]').count(),0);assert.equal(await page.locator('#platform-version').inputValue(),'Fictional historical beta');await page.locator('#platform-select').selectOption('Ubuntu');await close();assert.deepEqual((await state()).devices.find(d=>d.id===original.id),original);
 await open(original.name);await selectOS('Ubuntu');await save();let saved=(await state()).devices.find(d=>d.id===original.id);assert.equal(saved.typeDetails.customSoftware_archived_fixture,true);assert.equal(saved.typeDetails.catalogSoftware_notepad,true);assert.equal(saved.MicrosoftOffice,true);assert(!Object.hasOwn(saved.typeDetails,'MicrosoftOffice'));assert.deepEqual(saved.typeDetails.fictionalMetadata,{keep:true});
 await page.evaluate(id=>duplicateDevice(id),original.id);await page.locator('#device-editor-form').waitFor({state:'visible'});await page.locator('#dev-name').fill('Fictional duplicate retained desktop');await tab('networking');await page.locator('#dev-ip').fill('10.0.10.223');await save();const copied=(await state()).devices.find(d=>d.name==='Fictional duplicate retained desktop');assert.equal(copied.MicrosoftOffice,true);assert(!Object.hasOwn(copied.typeDetails,'MicrosoftOffice'));assert.equal(copied.typeDetails.customSoftware_archived_fixture,true);assert.equal(copied.typeDetails.catalogSoftware_notepad,true);assert.deepEqual(copied.typeDetails.fictionalMetadata,{keep:true});
 check('Duplicate retains archived/out-of-context selections, original legacy storage and unknown metadata while assigning a unique IP');
 await open(original.name);await tab('software');await page.locator('[data-retained-software] input[data-device-detail-field=MicrosoftOffice]').uncheck();await page.locator('[data-retained-software] input[data-device-detail-field=catalogSoftware_notepad]').uncheck();await save();await load();saved=(await state()).devices.find(d=>d.id===original.id);assert.equal(saved.MicrosoftOffice,false);assert.equal(saved.typeDetails.catalogSoftware_notepad,false);assert.equal(saved.typeDetails.customSoftware_archived_fixture,true);await page.evaluate(id=>openDeviceDetailView(id),original.id);await page.locator('#device-details-tab-software').click();assert.match(await page.locator('.device-details-dialog').innerText(),/Fictional archived utility/);assert.match(await page.locator('.device-details-dialog').innerText(),/Previously recorded — review/);await page.evaluate(()=>closeModal(true));
 check('Archived/hidden/out-of-context/missing-key/top-level records survive Cancel, Save and reload; only explicit unticks remove selections');
 for(const [width,height]of [[1440,950],[1366,600],[390,844],[320,568]])for(const theme of ['light','dark']){await page.setViewportSize({width,height});await page.evaluate(t=>document.documentElement.classList.toggle('dark',t==='dark'),theme);await open(original.name);await tab('software');assert(await page.locator('[data-retained-software]').isVisible());const dimensions=await page.locator('.device-editor-dialog').evaluate(e=>{const f=e.querySelector('.device-review-footer').getBoundingClientRect();return {overflow:e.scrollWidth-e.clientWidth,bottom:f.bottom};});assert(dimensions.overflow<=1);assert(dimensions.bottom<=height+1);if(theme==='dark'){const contrast=await page.locator('#device-form-installed-software-fields .device-review-check-item:not(:has(input:checked))').first().evaluate(e=>{const rgb=value=>value.match(/[\d.]+/g).slice(0,3).map(Number),lum=channels=>channels.map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;}).reduce((v,n,i)=>v+n*[.2126,.7152,.0722][i],0);let parent=e,bg;while(parent){bg=getComputedStyle(parent).backgroundColor;if(bg!=='rgba(0, 0, 0, 0)')break;parent=parent.parentElement;}const fg=lum(rgb(getComputedStyle(e).color)),back=lum(rgb(bg));return (Math.max(fg,back)+.05)/(Math.min(fg,back)+.05);});assert(contrast>=4.5,'Dark software labels need readable contrast: '+contrast);}await page.bringToFront();await page.locator('[data-retained-software]').scrollIntoViewIfNeeded();await page.locator('#device-form-tab-software').focus();await page.keyboard.press('End');assert.equal(await page.locator('#device-form-tab-notes').getAttribute('aria-selected'),'true');await close();}
 assert.deepEqual(errors,[]);console.log('Contextual catalogue checks completed.');
};

"use strict";

"use strict";

async function verifyCatalogueControls(session) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    spawnSync
  } = require('node:child_process');
  const {
    state,
    persisted,
    modal,
    mfaCode,
    root,
    address
  } = require('../fixtures/browser-session.cjs');
  const {
    openStaffAccount,
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    credentials,
    tmp,
    errors
  } = session;
  const password = credentials?.password || 'Test-Administrator-Password-2026!';

  // Approved catalogue content must be a real live Device page, not preview HTML.
  await page.locator('#sidebar [data-action="tab-devices"]').click();
  await page.locator('#main-content [data-action="select-device-section"][data-tab="overview"]').click();
  const approvedDeviceOverview = page.locator('#main-content [data-device-panel="overview"] .intelligence-panel[data-insight-panel="overview"]');
  await approvedDeviceOverview.waitFor();
  assert.equal(await approvedDeviceOverview.locator('.intelligence-metric').count(), 4, 'Approved Devices Overview must show four original-format saved-inventory totals');
  assert.equal(await approvedDeviceOverview.locator('.intelligence-two > article.intelligence-card').count(), 2, 'Device type and location must use approved Draft 03 intelligence cards, not legacy panels');
  assert.deepEqual(await approvedDeviceOverview.locator('.intelligence-two > article.intelligence-card h3').allTextContents(), ['Devices by Type', 'Devices by Location'], 'Approved Draft 03 intelligence card headings must appear in their original layout');
  assert.equal(await approvedDeviceOverview.locator('.intelligence-two .intelligence-card-head .iconwrap').count(), 2, 'Both approved intelligence cards must retain their original icon/header components');
  await page.locator('#main-content [data-action="select-device-section"][data-tab="types"]').click();
  await page.locator('#main-content .catalog-card [data-catalog-list="type"]').waitFor();
  const deviceTypeRows = page.locator('#main-content [data-catalog-row="type"]');
  const deviceTypeTotal = await deviceTypeRows.count();
  assert.ok(deviceTypeTotal > 0, 'Configured device types must appear in the approved catalogue layout');
  assert.ok(await page.locator('#main-content .catalog-header [data-action="open-manage-types"]').isVisible(), 'The existing Manage Device Types action must remain available');
  await page.locator('#main-content input[data-catalogue-search="type"]').fill('no-existing-device-type-match-2026');
  assert.equal(await page.locator('#main-content [data-catalog-row="type"]:visible').count(), 0, 'Approved catalogue search should hide non-matching device types');
  await page.locator('#main-content [data-action="clear-catalogue-list-search"][data-catalogue="type"]').click();
  assert.equal(await page.locator('#main-content [data-catalog-row="type"]:visible').count(), deviceTypeTotal, 'Clearing the catalogue search must restore all device types');

  // The pinned Batch 02 Type/Location manager, rename and delete confirmation,
  // while retaining protected Unknown and the original saved-data actions.
  await page.locator('#main-content [data-action="open-manage-types"]').click();
  const typeManager = page.locator('#modal-content .catalog-modal .device-catalogue-manager');
  await typeManager.waitFor();
  assert.equal(await page.locator('#catalog-modal-title').textContent(), 'Manage Device Types');
  assert.ok(await typeManager.locator('.catalog-modal-field #device-catalogue-new-entry-input').isVisible(), 'Device Type add input must use the original approved catalogue field');
  assert.ok(await typeManager.locator('.catalog-modal-field #device-catalogue-search-input').isVisible());
  assert.ok((await typeManager.locator('.catalog-manager-list .catalog-manager-row').count()) > 0, 'Device Type manager must render the original approved list and rows');
  const protectedType = typeManager.locator('.catalog-manager-row [data-action="rename-device-catalogue-entry"][data-name="Unknown"]');
  if (await protectedType.count()) assert.equal(await protectedType.isDisabled(), true, 'Protected Unknown type must not become editable');
  const renameType = typeManager.locator('.catalog-manager-row [data-action="rename-device-catalogue-entry"]:not([disabled])').first();
  assert.ok(await renameType.count(), 'At least one configured device type must be manageable');
  const originalTypeName = await renameType.getAttribute('data-name');
  await renameType.click();
  assert.equal(await page.locator('#catalog-modal-title').textContent(), 'Rename Device Type');
  assert.equal(await page.locator('#device-catalogue-rename-value').inputValue(), originalTypeName);
  await page.locator('#modal-content [data-action="cancel-rename"]').click();
  assert.equal(await page.locator('#catalog-modal-title').textContent(), 'Manage Device Types');
  await typeManager.locator('.catalog-manager-row [data-action="delete-device-type-or-location"]:not([disabled])').first().click();
  const confirmTypeDelete = page.locator('#delete-dialog[role="alertdialog"]');
  await confirmTypeDelete.waitFor();
  assert.ok(await confirmTypeDelete.locator('.catalog-modal .catalog-delete-warning').isVisible(), 'Confirmed deletions must retain the approved warning panel and preserve the confirmation step');
  await confirmTypeDelete.locator('[data-action="cancel-delete"]').click();
  assert.equal(await confirmTypeDelete.count(), 0, 'Cancel must close without deleting the type');
  await page.locator('#modal-content .catalog-modal-head [data-action="close-modal"]').click();
  assert.equal(await page.locator('#modal-container:not(.hidden)').count(), 0);
  await page.locator('#main-content [data-action="select-device-section"][data-tab="locations"]').click();
  await page.locator('#main-content .catalog-card [data-catalog-list="location"]').waitFor();
  assert.ok(await page.locator('#main-content .catalog-header [data-action="open-manage-locations"]').isVisible(), 'The existing Manage Locations action must remain available');
  await page.locator('#main-content [data-action="open-manage-locations"]').click();
  const locationManager = page.locator('#modal-content .catalog-modal .device-catalogue-manager');
  await locationManager.waitFor();
  assert.equal(await page.locator('#catalog-modal-title').textContent(), 'Manage Locations');
  assert.ok((await locationManager.locator('.catalog-manager-list .catalog-manager-row').count()) > 0);
  assert.ok(await locationManager.locator('#device-catalogue-new-entry-input').isVisible());
  await page.locator('#modal-content .catalog-modal-head [data-action="close-modal"]').click();

  // The copied Batch 02 page components must also render and filter live records.
  for (const section of ['types', 'locations', 'manufacturers', 'models', 'software', 'services']) {
    await page.locator('#main-content [data-action="select-device-section"][data-tab="' + section + '"]').click();
    const panel = page.locator('#main-content .catalog-section');
    await panel.evaluate(el => Promise.all(el.getAnimations({
      subtree: true
    }).map(animation => animation.finished)));
    assert.equal(await page.locator('.device-tabs .section-tab-icon[aria-hidden="true"][focusable="false"]').count(), 8, 'All eight main Device tabs retain labels and decorative shared icons');
    assert.equal(await panel.evaluate(el => el.firstElementChild.getBoundingClientRect().top - document.querySelector('.device-tabs').getBoundingClientRect().bottom), 16, 'Catalogue content uses the shared 16px entrance gap');
    assert.equal(await panel.locator(':scope > .intelligence-grid.catalog-kpis > .intelligence-metric').count(), 3, 'The source catalogue KPI hierarchy must render for ' + section);
    assert.equal(await panel.locator(':scope > .catalog-card').first().locator(':scope > .catalog-card-top + .catalog-toolbar + .catalog-list + .catalog-count').count(), 1, 'The source catalogue header, filters, records and count must stay in order for ' + section);
    await page.setViewportSize({
      width: 390,
      height: 844
    });
    assert.equal(await panel.locator('.catalog-kpis').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 1, 'Pinned catalogue KPIs must stack on a 390px screen for ' + section);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'Catalogue controls must not overflow the mobile document for ' + section);
    const selected = page.locator('.device-tabs [data-tab="' + section + '"]');
    await page.waitForFunction(section => {
      const el = document.querySelector('.device-tabs [data-tab="' + section + '"]');
      if (!el) return false;
      const a = el.getBoundingClientRect(),
        b = el.parentElement.getBoundingClientRect();
      return a.left >= b.left - 1 && a.right <= b.right + 1;
    }, section);
    assert.equal(await selected.evaluate(el => {
      const a = el.getBoundingClientRect(),
        b = el.parentElement.getBoundingClientRect();
      return a.left >= b.left - 1 && a.right <= b.right + 1;
    }), true, 'The active mobile catalogue tab must remain visible after rendering ' + section);
    const focusedTab = await page.locator('.device-tabs [data-tab="inventory"]').evaluate(el => {
      const position = {
          x: scrollX,
          y: scrollY
        },
        selection = activeDeviceDetailsTab;
      el.focus({
        preventScroll: true
      });
      const tab = el.getBoundingClientRect(),
        strip = el.parentElement.getBoundingClientRect();
      return {
        visible: tab.left >= strip.left - 1 && tab.right <= strip.right + 1,
        unchanged: selection === activeDeviceDetailsTab && position.x === scrollX && position.y === scrollY
      };
    });
    assert.ok(focusedTab.visible && focusedTab.unchanged, 'Focusing another mobile tab reveals its label without changing selection or document scroll');
    await page.setViewportSize({
      width: 1440,
      height: 950
    });
  }
  await page.locator('#main-content [data-action="select-device-section"][data-tab="inventory"]').click();
  const inventoryTypeTrigger = page.locator('.device-filter:has(#device-type-filter) .caffoot-search-trigger');
  await inventoryTypeTrigger.waitFor();
  assert.ok(await inventoryTypeTrigger.evaluate(trigger => {
    const original = getComputedStyle(document.getElementById('device-type-filter')),
      live = getComputedStyle(trigger);
    return ['border', 'borderRadius', 'padding', 'fontFamily', 'fontSize', 'fontWeight', 'color'].every(property => original[property] === live[property]);
  }), 'Searchable Device Type must retain the approved native control presentation');
  await inventoryTypeTrigger.click();
  const typeSearch = page.locator('.caffoot-search-popup:visible .caffoot-search-input');
  await typeSearch.fill('no-matching-device-type');
  assert.equal(await page.locator('.caffoot-search-popup:visible [role="option"]').count(), 0);
  await typeSearch.fill('Server');
  await page.locator('.caffoot-search-popup:visible [role="option"]').first().click();
  assert.notEqual(await page.locator('#device-type-filter').inputValue(), '');
  await page.locator('[data-action="clear-device-filters"]').first().click();
  await page.locator('#main-content [data-action="select-device-section"][data-tab="manufacturers"]').click();
  await page.locator('#manufacturer-search').fill('no-matching-catalogue-record');
  assert.equal(await page.locator('[data-manufacturer-row]:visible').count(), 0, 'Search must hide source catalogue rows, including their flex layout');
  await page.locator('[data-action="manufacturer-reset"]').click();
  assert.ok((await page.locator('[data-manufacturer-row]:visible').count()) > 0, 'Clear Filters must restore live catalogue rows');

  // Pinned Batch 02 catalogue dialogs: source structure, original input IDs and responsive multi-type fields.
  await page.locator('#main-content [data-action="select-device-section"][data-tab="manufacturers"]').click();
  await page.locator('#main-content [data-action="manufacturer-add"]').click();
  const catalogDialog = page.locator('#modal-content .catalog-modal');
  await catalogDialog.waitFor();
  assert.ok(await catalogDialog.locator('.catalog-modal-head .eyebrow').isVisible());
  assert.ok(await catalogDialog.locator('.catalog-modal-field #manufacturer-name').isVisible());
  assert.ok(await catalogDialog.locator('.catalog-modal-actions [data-action="save-catalogue-manufacturer"]').isVisible());
  assert.ok((await catalogDialog.locator('.catalog-type-field[data-multi-device-types="manufacturers"] .catalog-type-option input[name="catalogue-manufacturer-device-type"]').count()) > 1);
  const beforeCatalogueViewport = page.viewportSize();
  await page.setViewportSize({
    width: 390,
    height: 844
  });
  assert.equal(await catalogDialog.locator('.catalog-type-options').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 1, 'Approved manufacturer type checkboxes must form a single column on narrow screens');
  await page.setViewportSize(beforeCatalogueViewport);
  await catalogDialog.locator('.catalog-modal-head [data-action="close-modal"]').click();
  assert.ok(await page.locator('#modal-container').evaluate(el => el.classList.contains('hidden')));
  const originalManufacturer = page.locator('#main-content [data-action="built-in-manufacturer-edit"]').first();
  if (await originalManufacturer.count()) {
    await originalManufacturer.click();
    assert.ok(await catalogDialog.locator('.catalog-modal-field #built-in-manufacturer-name').isVisible());
    await catalogDialog.locator('.catalog-modal-head [data-action="close-modal"]').click();
  }
  await page.locator('#main-content [data-action="select-device-section"][data-tab="models"]').click();
  await page.locator('#main-content [data-action="model-add"]').click();
  assert.ok(await catalogDialog.locator('.catalog-modal-field #hardware-model-manufacturer-select').isVisible());
  assert.ok(await catalogDialog.locator('.catalog-modal-field #model-device-type').isVisible());
  await catalogDialog.locator('.catalog-modal-head [data-action="close-modal"]').click();
  await page.locator('#main-content [data-action="select-device-section"][data-tab="software"]').click();
  await page.locator('#main-content [data-action="software-custom-add"]').click();
  assert.ok(await catalogDialog.locator('.catalog-modal-field #software-custom-name').isVisible());
  assert.ok((await catalogDialog.locator('.catalog-type-field[data-multi-device-types="software"] input[name="software-custom-type"]').count()) > 1);
  assert.ok(await catalogDialog.locator('.catalog-modal-actions [data-action="software-custom-save"]').isVisible());
  await catalogDialog.locator('.catalog-modal-head [data-action="close-modal"]').click();
  await page.locator('#main-content [data-action="select-device-section"][data-tab="services"]').click();
  await page.locator('#main-content [data-action="server-catalog-add"]').click();
  assert.ok(await catalogDialog.locator('.catalog-modal-field #server-service-name-input').isVisible());
  assert.ok(await catalogDialog.locator('.catalog-modal-actions [data-action="server-catalog-save"]').isVisible());
  await catalogDialog.locator('.catalog-modal-head [data-action="close-modal"]').click();
  console.log('Approved catalogue modal structure and mobile multi-type field coverage passed');
  await modal(page, 'openManageLocationsModal');
  await page.locator('#device-catalogue-new-entry-input').fill('Office');
  await page.locator('[data-action="add-device-type-or-location"][data-kind="location"]').click();
  await persisted(page, s => s.settings.deviceLocations?.includes('Office'), 'Location');
  await page.waitForFunction(() => document.getElementById('toast-message')?.textContent.includes('Location added successfully.'));
  await page.evaluate(() => closeModal(true));
  console.log('Managed location add passed');
}

"use strict";

"use strict";

async function verifySoftwareAvailability(session) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    spawnSync
  } = require('node:child_process');
  const {
    state,
    persisted,
    modal,
    mfaCode,
    root,
    address
  } = require('../fixtures/browser-session.cjs');
  const {
    openStaffAccount,
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    credentials,
    tmp,
    errors
  } = session;
  const password = credentials?.password || 'Test-Administrator-Password-2026!';
  await page.locator('#sidebar [data-action="tab-devices"]').click();
  await page.locator('#main-content [data-action="select-device-section"][data-tab="software"]').click();
  const catalogDialog = page.locator('#modal-content .catalog-modal');
  await page.locator('#main-content [data-action="software-custom-edit"]').first().click();
  const availabilityToggle = catalogDialog.locator('[data-action="software-toggle"]').first();
  const availabilityName = await availabilityToggle.getAttribute('data-name');
  const availabilityType = await availabilityToggle.getAttribute('data-type');
  await availabilityToggle.click();
  await persisted(page, s => s.settings?.softwareTypeExclusions?.[availabilityName]?.includes(availabilityType), 'Built-in software visibility');
  await page.waitForFunction(() => document.querySelector('#modal-container [data-action="software-toggle"]')?.textContent.endsWith(' · Hidden'));
  await availabilityToggle.click();
  await persisted(page, s => !s.settings?.softwareTypeExclusions?.[availabilityName]?.includes(availabilityType), 'Restored built-in software visibility');
  await page.waitForFunction(() => document.querySelector('#modal-container [data-action="software-toggle"]')?.textContent.endsWith(' · Available'));
  await catalogDialog.locator('.catalog-modal-head [data-action="close-modal"]').click();
  console.log('Software visibility hide/restore persisted in SQLite and modal labels refreshed');
}

"use strict";

"use strict";

async function verifyLocationPropagation(session) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    spawnSync
  } = require('node:child_process');
  const {
    state,
    persisted,
    modal,
    mfaCode,
    root,
    address
  } = require('../fixtures/browser-session.cjs');
  const {
    openStaffAccount,
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    credentials,
    tmp,
    errors
  } = session;
  const password = credentials?.password || 'Test-Administrator-Password-2026!';
  const sub = await state(page),
    device = sub.devices.find(d => d.name === 'browser-device');
  await modal(page, 'openManageLocationsModal');
  await page.locator('[data-action="rename-device-catalogue-entry"][data-kind="location"][data-name="Office"]').click();
  await page.locator('#device-catalogue-rename-value').fill('Workshop');
  await page.locator('[data-action="save-rename"][data-kind="location"]').click();
  await persisted(page, s => s.devices.some(d => d.id === device.id && d.location === 'Workshop'), 'Location rename');
  await page.reload();
  await page.locator('#app .header-account').waitFor();
  assert.equal((await state(page)).devices.find(d => d.id === device.id).location, 'Workshop');
  await modal(page, 'openManageLocationsModal');
  await page.locator('[data-action="delete-device-type-or-location"][data-kind="location"][data-name="Workshop"]').click();
  await page.locator('[data-action="confirm-delete"]').click();
  await persisted(page, s => s.devices.some(d => d.id === device.id && d.location === 'Unknown'), 'Location delete');
  await page.waitForFunction(() => document.getElementById('toast-message')?.textContent.includes('deleted.'));
  await page.evaluate(() => closeModal(true));
  console.log('Dependent location rename/delete and reload passed');
}

"use strict";

async function verifyCatalogueThemeStates(session) {
let width,theme;

  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    root,
    address
  } = require('../fixtures/browser-session.cjs');
  const {
    openStaffAccount,
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    tmp,
    credentials
  } = session;
  const out = tmp,
    results = [],
    measurements = [],
    errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const go = async tab => page.evaluate(tab => {
    closeModal(true);
    switchTab(tab);
  }, tab);
  async function checkLayout(name, modal = false) {
    await page.waitForTimeout(50);
    const values = await measure(page);
    assert.equal(values.overflow, false, name + ' page overflow');
    assert.equal(values.dark, theme === 'dark', name + ' theme');
    const inline = page.locator('#main-content .modal[role="dialog"]:visible').first();
    const inlineVisible = await inline.count();
    modal = modal || !!inlineVisible;
    if (modal) {
      const r = await (inlineVisible ? inline : page.locator('#modal-content')).evaluate(e => {
        if (getComputedStyle(e).display === 'contents') e = e.firstElementChild;
        const r = e.getBoundingClientRect();
        return {
          y: r.y,
          bottom: r.bottom
        };
      });
      assert.ok(r.y >= -1 && r.bottom <= page.viewportSize().height + 1, name + ' dialog within viewport');
    }
  }
  const {
    measurePresentation: measure
  } = require('../settings/navigation.cjs');
  for (width of [1440, 390]) for (theme of ['light', 'dark']) {
await page.evaluate(theme=>caffootSetTheme(theme),theme);

    await page.setViewportSize({
      width,
      height: width === 1440 ? 950 : 844
    });
    await go('devices');
    for (const section of ['types', 'locations', 'manufacturers', 'models', 'software', 'services']) {
      await page.evaluate(section => {
        activeDeviceDetailsTab = section;
        renderContent();
      }, section);
      await checkLayout('catalogue-' + section);
      await page.evaluate(section => {
        if (section === 'types' || section === 'locations') openDeviceCatalogueManager(section === 'types' ? 'type' : 'location');
        if (section === 'manufacturers') openHardwareManufacturerManager();
        if (section === 'models') openHardwareModelManager();
        if (section === 'software') openSoftwareCatalogueEditor();
        if (section === 'services') openServerServiceEditor();
      }, section);
      await checkLayout('catalogue-dialog-' + section, true);
      await page.evaluate(() => closeModal(true));
    }
    await page.evaluate(() => {
      activeDeviceDetailsTab = 'overview';
      renderContent();
    });
    for (const tab of ['hardware', 'os', 'software', 'quality']) {
      await page.locator('[data-action="device-intelligence-tab"][data-tab="' + tab + '"]').click();
      await checkLayout('intelligence-' + tab);
    }
  }
  assert.deepEqual(errors, []);
}

const {run,prepareStaffEquipment}=require('../fixtures/browser-session.cjs');

async function runAll(){
const failures=[];
for(const check of [
async()=>{await run(verifyContextualCatalogue);},
async()=>{await run(verifyCatalogueControls,{profile:'empty'});},
async()=>{await run(verifySoftwareAvailability,{profile:'empty'});},
async()=>{await run(verifyLocationPropagation,{profile:'compatibility'});},
async()=>{await run(verifyCatalogueThemeStates);}
]){try{await check();}catch(error){console.error(error);failures.push(error);}}
if(failures.length)throw new AggregateError(failures,'Feature browser checks failed');
}
if(require.main===module)runAll().catch(error=>{console.error(error);process.exitCode=1;});
