// Check the Rack interface using the application's own controls and saved inventory.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {run, state, persisted} = require('../fixtures/browser-session.cjs');
const {layoutSuite, checkValidationAppearance} = require('../fixtures/ui-layout.cjs');

const deviceById = (inventory, id) => inventory.devices.find(device => device.id === id);
const accessoryById = (inventory, id) => inventory.rackAccessories.find(accessory => accessory.id === id);
const savedRecords = ({devices, racks, rackAccessories, ipAllocations, changeHistory}) =>
  ({devices, racks, rackAccessories, ipAllocations, changeHistory});

async function submit(page, form) {
  await page.locator(`${form} [type="submit"]`).click();
}

async function closeEditor(page) {
  await page.evaluate(() => closeModal(true));
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  await page.waitForFunction(async () => {
    const inventory = await (await fetch('/api/inventory/state')).json();
    return !Object.keys(inventory.deviceEditors || {}).length;
  });
}

async function openRack(page, rackId, face = 'front') {
  await page.evaluate(({rackId, face}) => {
    switchTab('racks');
    activeRackSection = 'inventory';
    isRackDetailOpen = true;
    selectedRackId = rackId;
    activeRackTab = 'view';
    activeRackFace = face;
    renderContent();
  }, {rackId, face});
  await page.locator('.rack-elevation').waitFor();
  assert.equal(await page.locator('#main-content .racks-tabs [aria-selected="true"]').count(), 1);
  assert.equal(await page.locator('#main-content .subnav, #main-content .footer').count(), 0);
}

async function selectOverview(page, tab) {
  await page.evaluate(tab => {
    switchTab('racks');
    activeRackSection = 'overview';
    activeRackOverviewTab = tab;
    renderContent();
  }, tab);
  await page.locator('#rack-overview-stats').waitFor();
}

async function post(context, address, route, payload, expected = true) {
  const session = await (await context.request.get(`${address}/api/session`)).json();
  const response = await context.request.post(`${address}${route}`, {
    headers: {Origin: address, 'X-CSRF-Token': session.csrf_token, 'X-Caffoot-Connections':'41'}, data: payload
  });
  const body = await response.text();
  assert.equal(response.ok(), expected, body);
  return JSON.parse(body);
}

async function openAccountContext(session, name) {
  // The shared fixture provides genuine signed-in accounts with different permissions.
  const identities = JSON.parse(fs.readFileSync(path.join(session.tmp, 'placement-sessions.json')));
  const context = await session.browser.newContext({ignoreHTTPSErrors: true});
  await context.addCookies([{name: identities.cookie, value: identities[name], url: session.address}]);
  return context;
}

async function checkNativeControls(session) {
  const {page, context, address} = session;
  const initial = savedRecords(await state(page));
  // A direct mount follows its rack. The stored independent value is kept for release.
  await page.evaluate(() => {switchTab('devices'); openDeviceModal('mounted');});
  await page.locator('#device-editor-form').waitFor();
  const room = page.locator('#rack-room');
  assert.equal(await room.inputValue(), 'Rack Room');
  assert.equal(await room.evaluate(field => field.readOnly), true);
  assert.ok(await page.locator('#dev-location').isHidden());
  assert.ok(await page.getByRole('button',{name:'+ Add Location',exact:true}).count() === 0);
  assert.equal(await page.locator('#dev-location').inputValue(), 'Original Rack Name');
  await page.locator('#dev-rack-id').selectOption('rack-b');
  assert.equal(await room.inputValue(), 'Second Rack Room');
  await page.locator('#dev-rack-id').selectOption('rack');
  assert.equal(await room.inputValue(), 'Rack Room');
  assert.equal(await page.locator('#dev-location').inputValue(), 'Original Rack Name');
  await closeEditor(page);
  // A shelf still allows a deliberate independent Location.
  await page.evaluate(() => {switchTab('devices');openDeviceModal('shelf');});
  await page.locator('#device-editor-form[data-device-id="shelf"]').waitFor();
  const shelfLocation = page.locator('#dev-location');
  assert.equal(await shelfLocation.inputValue(), 'Original Shelf Location');
  await page.locator('#dev-shelf-rack').selectOption('rack-b');
  assert.equal(await shelfLocation.inputValue(), 'Second Rack Room');
  await shelfLocation.selectOption('Office');
  await page.locator('#dev-shelf-rack').selectOption('rack');
  assert.equal(await shelfLocation.inputValue(), 'Office');
  await closeEditor(page);
  await page.evaluate(() => openDeviceModal());
  await page.locator('#device-editor-form').waitFor();
  await page.locator('#dev-type').selectOption('Switch');
  await page.locator('#dev-mount-type').selectOption('Rack Mounted');
  await page.locator('#dev-rack-id').selectOption('rack');
  assert.equal(await room.inputValue(), 'Rack Room');
  assert.ok(await room.isVisible());
  await closeEditor(page);
  // A missing U must prevent submission and show an error at the form, not behind it.
  await page.evaluate(() => openDeviceModal('mounted'));
  await page.locator('#device-editor-form').waitFor();
  await page.locator('#dev-rack-u').selectOption('');
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('#dev-rack-u')?.getAttribute('aria-invalid') === 'true');
  const feedback = page.locator('#device-editor-form').locator('[data-validation-message]:visible');
  assert.equal(await feedback.count(),1);
  assert.ok((await page.locator('#dev-rack-u').getAttribute('aria-describedby')).split(/\s+/).includes(await feedback.getAttribute('id')));
  assert.match(await feedback.innerText(), /Start U/i);
  assert.ok(await feedback.isVisible());
  // Error feedback moves focus on the next animation frame.
  await page.waitForFunction(() => document.querySelector('#device-editor-form')?.contains(document.activeElement));
  const message = await feedback.innerText();
  // The global notification uses utility classes, not the retired toast selectors.
  const notification = page.locator('#toast');
  assert.equal(await notification.getAttribute('role'), 'status');
  assert.equal(await notification.getAttribute('aria-live'), 'polite');
  assert.equal(await notification.evaluate(toast => toast.matches('.toast, .toast.show, .toast[hidden]')), false);
  await page.evaluate(() => showNotification('Rack notification check', 'success'));
  await page.waitForFunction(() => {
    const toast = document.getElementById('toast');
    return toast.dataset.notificationType === 'success' && getComputedStyle(toast).opacity === '1' &&
      !toast.matches('.toast, .toast.show, .toast[hidden]');
  });
  assert.equal(await page.locator('#toast-message').textContent(), 'Rack notification check');
  for (const width of [1440, 390]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({width, height: 900});
    await page.evaluate(({theme, message}) => {
      caffootSetTheme(theme);
      showNotification(message, 'error');
    }, {theme, message});
    await page.waitForFunction(() => {
      const toast = document.getElementById('toast'), bounds = toast.getBoundingClientRect();
      return toast.dataset.notificationType === 'error' && getComputedStyle(toast).opacity === '1' &&
        !toast.matches('.toast, .toast.show, .toast[hidden]') &&
        bounds.top >= 0 && bounds.bottom <= innerHeight && Number(getComputedStyle(toast).zIndex) >= 10000;
    });
  }
  await closeEditor(page);
  assert.deepEqual(savedRecords(await state(page)), initial);
  await page.setViewportSize({width: 1440, height: 950});
  await page.evaluate(() => caffootSetTheme('light'));
  // Turning Racks off hides shelf information without removing the stored association.
  await post(context, address, '/api/settings/features', {feature: 'racks', enabled: false, confirmDisable: true});
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => {switchTab('devices'); openDeviceDetailView('shelf');});
  const detail = page.locator('#modal-content');
  assert.match(await detail.innerText(), /Rack information is not available with your current access/);
  assert.doesNotMatch(await detail.innerText(), /Printer Shelf|Network Rack|Shelf U4/);
  await closeEditor(page);
  await page.evaluate(() => openDeviceModal('shelf'));
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-location').inputValue(), 'Original Shelf Location');
  assert.ok(await page.locator('#dev-location').isDisabled());
  await closeEditor(page);
  await post(context, address, '/api/settings/features', {feature: 'racks', enabled: true});
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  const restored = await state(page);
  for (const field of ['devices', 'racks', 'rackAccessories', 'ipAllocations'])
    assert.deepEqual(restored[field], initial[field]);
}

async function checkOverview(page) {
  const original = savedRecords(await state(page));
  // The fixture has two 12U racks, one mounted switch and two shelves. A device
  // resting on a shelf does not use an extra U or count as a rack-mounted device.
  for (const width of [1440, 390]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({width, height: 900});
    await page.evaluate(theme => caffootSetTheme(theme), theme);
    for (const [tab, headings] of [
      ['capacity', ['Combined Face Utilisation', 'Front And Rear Occupancy', 'Largest Contiguous Free Space']],
      ['equipment', ['Mounted Equipment By Type', 'Devices And Accessories By Rack', 'How To Read These Charts']],
      ['locations', ['Racks By Location', 'Mounted Devices By Location', 'How To Read Location Charts']]
    ]) {
      await selectOverview(page, tab);
      assert.deepEqual(await page.locator('#rack-overview-stats strong').allTextContents(), ['2', '24U', '1', '2']);
      assert.deepEqual((await page.locator('#rack-overview-stats .metric-name').allTextContents()).map(label => label.trim()),
        ['Total Racks', 'Physical Rack Capacity', 'Mounted Devices', 'Rack Accessories']);
      const insights = page.locator('#rack-overview-insights');
      for (const heading of headings) assert.ok(await insights.getByRole('heading', {name: heading, exact: true}).isVisible());
      // Compare the displayed figures with the known inventory, not with a second calculation.
      const charts = Object.fromEntries(await insights.locator('h3').evaluateAll(headings =>
        headings.map(heading => [heading.textContent, [...heading.parentElement.parentElement.querySelectorAll('strong')]
          .map(value => [value.previousElementSibling?.textContent, value.textContent])])));
      if (tab === 'capacity') {
        assert.ok(await insights.getByRole('img', {name: '3 of 48 rack units occupied', exact: true}).isVisible());
        assert.deepEqual(charts['Front And Rear Occupancy'], [['Front Occupied', '2U'], ['Rear Occupied', '1U']]);
        assert.deepEqual(charts['Largest Contiguous Free Space'], [['Second Rack', '12U'], ['Network Rack', '10U']]);
      } else if (tab === 'equipment') {
        assert.deepEqual(charts['Mounted Equipment By Type'], [['Switch', '1']]);
        assert.deepEqual(charts['Devices And Accessories By Rack'],
          [['Devices', '1'], ['Accessories', '1'], ['Devices', '0'], ['Accessories', '1']]);
      } else {
        assert.deepEqual(charts['Racks By Location'], [['Rack Room', '1'], ['Second Rack Room', '1']]);
        assert.deepEqual(charts['Mounted Devices By Location'], [['Rack Room', '1'], ['Second Rack Room', '0']]);
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    const capacity = page.locator('[data-action="select-rack-overview-tab"][data-tab="capacity"]');
    await capacity.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => activeRackOverviewTab === 'capacity');
  }
  // Check the label for a legacy blank location without changing the saved record.
  const recordedLocation = await page.evaluate(() => {
    const originalLocation = appState.racks[0].location;
    appState.racks[0].location = '';
    return originalLocation;
  });
  try {
    await selectOverview(page, 'locations');
    assert.equal(await page.locator('#rack-overview-insights').getByText('Not Recorded',{exact:true}).count(),2);
    const rackId = await page.evaluate(() => appState.racks[0].id);
    await openRack(page, rackId);
    assert.match(await page.locator('.rack-elev-bottom').innerText(), /^Not Recorded • Total Height:/);
    const counts = page.locator('.rack-elev-top .muted');
    assert.match(await counts.innerText(), /^0 devices · 1 horizontal accessory · /);
    await openRack(page, rackId, 'rear');
    assert.match(await counts.innerText(), /^1 device · 0 horizontal accessories · /);
  } finally {
    await page.evaluate(location => { appState.racks[0].location = location; }, recordedLocation);
  }
  assert.deepEqual(savedRecords(await state(page)), original);
  await page.setViewportSize({width: 1440, height: 950});
  await page.evaluate(() => caffootSetTheme('light'));
}

async function checkRackEditor(page) {
  // Use the approved Compact Rack reference for the ordinary editor and its
  // expanded and locked-dimension states. The measurements do not save records.
  const rackFixture = (heading, expanded = false) => ({
    root: '#modal-content > .rack-modal[role="dialog"]',
    required: 'form[data-form-action="rack"]',
    role: 'IT rack editor',
    source: 'interface/screens/racks.html:228-255; interface/styles/racks.css:265',
    cap: 580,
    gutter: 10,
    rules: width => ({
      '.rack-modal-top h2': {count:1, text:heading, css:{fontSize:'21px'}},
      '.rack-form-grid': {count:1, css:{rowGap:'14px', columnGap:'14px'}},
      '.rack-form-grid > .rack-field': {css:{rowGap:'6px'}},
      '#rack-name': {size:{height:42}},
      // Longer location lists keep the native select as a hidden value source.
      // Require exactly one visible representation, with the same approved size.
      '#rack-location, #rack-location[data-caffoot-search="true"].caffoot-search-native + .caffoot-select-host > button.caffoot-search-trigger': {count:1,size:{height:42}},
      '#rack-type': {size:{height:42}},
      '#rack-height': {size:{height:42}},
      '#rack-width': {size:{height:42}},
      '#rack-depth': {size:{height:42}},
      '#rack-new-location': expanded ? {size:{height:42}} : {count:0,present:1},
      '#rack-height-custom': expanded ? {size:{height:42}} : {count:0,present:1},
      '.rack-form-actions [type="submit"]': {count:1,text:'Save Rack',...(width<=700 ? {min:{height:44}} : {})},
      '.rack-form-actions [data-action="cancel-rack-from-device"]': {count:1,text:'Cancel',...(width<=700 ? {min:{height:44}} : {})}
    })
  });
  const layout = layoutSuite({
    'rack-add':rackFixture('Add Network Rack'),
    'rack-add-expanded':rackFixture('Add Network Rack',true),
    'rack-edit':rackFixture('Edit Network Rack')
  });
  await page.evaluate(() => openRackModal());
  const form = 'form[data-form-action="rack"]';
  await page.locator(form).waitFor();
  await layout.measure(page,'rack-add');
  assert.equal(await page.locator('#rack-width').inputValue(), '600');
  assert.equal(await page.locator('#rack-depth').inputValue(), '600');
  await page.locator('#rack-name').fill('Test Rack <&>');
  assert.ok(await page.locator('#rack-location option[value="Rack Room"]').count());
  await page.locator('#rack-location').selectOption('__caffoot_create_location__');
  await page.locator('#rack-new-location').fill('Test Room');
  await page.locator('#rack-height').selectOption('custom');
  await page.locator('#rack-height-custom').fill('12');
  await page.locator('#rack-depth').fill('800');
  await layout.measure(page,'rack-add-expanded');
  await submit(page, form);
  const created = await persisted(page, inventory => inventory.racks.some(rack => rack.name === 'Test Rack <&>'), 'Rack creation');
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  const rack = created.racks.find(rack => rack.name === 'Test Rack <&>');
  assert.equal(rack.heightU, 12);
  assert.equal(rack.depthMm, 800);
  assert.equal(rack.location, 'Test Room');
  assert.ok(created.settings.deviceLocations.includes('Test Room'));
  await page.evaluate(id => openRackModal(id), rack.id);
  await page.locator(form).waitFor();
  await layout.measure(page,'rack-edit');
  for (const field of ['#rack-height', '#rack-width', '#rack-depth', '#rack-type'])
    assert.ok(await page.locator(field).isDisabled());
  assert.equal(await page.locator('#rack-location').inputValue(), 'Test Room');
  await page.locator('#rack-location').selectOption('__caffoot_create_location__');
  await page.locator('#rack-new-location').fill('Updated Room');
  await submit(page, form);
  const updated=await persisted(page, inventory => inventory.racks.some(item => item.id === rack.id && item.location === 'Updated Room'), 'Rack edit');
  assert.ok(updated.settings.deviceLocations.includes('Updated Room'));
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  layout.finish();
  return rack.id;
}

async function dragEquipment(page, sourceSelector, targetSelector, invalid = false, vertical = false, railFraction = 0.25) {
  // Dispatch the real drag events. The application chooses the U, paints the
  // preview, checks the move and saves it; the test does not calculate a placement.
  const preview = await page.evaluate(({sourceSelector, targetSelector, vertical, railFraction}) => {
    const source = document.querySelector(sourceSelector), target = document.querySelector(targetSelector);
    if (!source?.draggable || !target) throw Error('Rack drag controls are missing');
    const transfer = new DataTransfer(), from = source.getBoundingClientRect(), to = target.getBoundingClientRect();
    const point = {clientX: to.x + to.width / 2, clientY: vertical ? to.bottom - to.height * railFraction : to.bottom - 5};
    source.dispatchEvent(new DragEvent('dragstart', {bubbles: true, dataTransfer: transfer,
      clientX: from.x + from.width / 2, clientY: from.bottom - 5}));
    target.dispatchEvent(new DragEvent('dragover', {bubbles: true, cancelable: true, dataTransfer: transfer, ...point}));
    const preview = document.querySelector('.rack-drop-preview');
    const labels = document.querySelectorAll('.rack-drag-hud');
    const result = {label: labels[0]?.textContent, labelCount: labels.length,
      previewText: preview?.textContent, invalid: preview?.classList.contains('invalid')};
    target.dispatchEvent(new DragEvent('drop', {bubbles: true, cancelable: true, dataTransfer: transfer, ...point}));
    source.dispatchEvent(new DragEvent('dragend', {bubbles: true, dataTransfer: transfer, ...point}));
    return result;
  }, {sourceSelector, targetSelector, vertical, railFraction});
  assert.equal(preview.invalid, invalid);
  assert.equal(preview.labelCount, 1);
  assert.equal(preview.previewText, '');
  assert.match(preview.label, invalid ? /Occupied \/ invalid/ : /Move to U/);
  return preview;
}

// A real drag can finish after the user selects the opposite rack face.
async function checkHeldPlacementDeparture(page,source,target,vertical=false){
  const endpoint='**/api/devices/edit/save';
  let release,seen,finished;const gate=new Promise(r=>release=r),started=new Promise(r=>seen=r),completed=new Promise(r=>finished=r);
  let writes=0;
  const handler=async route=>{
    writes++;const response=await route.fetch();
    assert.equal(response.status(),200,await response.text());
    seen();await gate;try{await route.fulfill({response});}finally{finished();}
  };
  await page.route(endpoint,handler);
  try{
    await dragEquipment(page,source,target,false,vertical);
    await started;
    const rear=page.locator('.rack-elev-top [data-action="rack-face-rear"]');
    await rear.click();await rear.focus();
    assert.equal(await rear.getAttribute('aria-pressed'),'true');
    await page.evaluate(()=>{
      window.rackCompletionPage=document.querySelector('#main-content').firstElementChild;
      window.rackCompletionDone=false;
      {
        const toast=document.querySelector('#toast-message');
        const observer=new MutationObserver(()=>{
          if(toast.textContent==='Rack placement saved.'){observer.disconnect();window.rackCompletionDone=true;}
        });
        observer.observe(toast,{childList:true,characterData:true,subtree:true});
      }
    });
    release();
    await page.waitForFunction(()=>window.rackCompletionDone);
    assert.equal(writes,1);
    assert.ok(await rear.evaluate(el=>el===document.activeElement));
    assert.ok(await page.evaluate(()=>window.rackCompletionPage===document.querySelector('#main-content').firstElementChild),'The newer Rack face must not be redrawn');
    assert.equal(await rear.getAttribute('aria-pressed'),'true');
  }finally{release();if(writes)await completed;await page.unroute(endpoint,handler);}
}

const rackAction={count:1,reachable:true,title:true};
const rackSelect=selector=>selector+', '+selector+'[data-caffoot-search="true"].caffoot-search-native + .caffoot-select-host > button.caffoot-search-trigger';
const startTrigger='[name="startU"].caffoot-search-native + .caffoot-select-host > button.caffoot-search-trigger';
function rackDialog(required,extra,cancel='close-modal') {
  return {root:'#modal-content > .rack-modal[role="dialog"]',role:'Racks editor',source:'interface/screens/racks.html',
    required,cap:580,rules:width=>{
      const action={...rackAction,...(width<=700?{min:{height:44}}:{})};
      return {'.rack-form-actions [type="submit"]':action,
        [`.rack-form-actions [data-action="${cancel}"]`]:{...action,text:'Cancel'},...extra};
    }};
}

async function checkRackStartSelection({page, context, address}) {
  const rackId='rack';
  // Fill the front whilst leaving the rear available for the device and accessory.
  for (const [id, face, startU, heightU] of [
    ['front-lower', 'front', 1, 3], ['front-upper', 'front', 5, 8], ['rear-shelf', 'rear', 6, 1]
  ]) {
    await post(context,address,'/api/inventory/record/save',{collection:'rackAccessories',id,record:{
      id,rackId,type:face==='front'?'blank':'shelf',name:id,face,startU,heightU,side:null,portCount:null
    }});
  }
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await openRack(page,rackId,'rear');
  const before=savedRecords(await state(page));
  await page.getByRole('button',{name:'Edit rack placement for Mounted Switch',exact:true}).click();
  const deviceStart=page.locator('#assign-u-start');
  const deviceTrigger=page.getByRole('button',{name:'Available start U position',exact:true});
  await deviceTrigger.waitFor();
  assert.equal(await deviceTrigger.innerText(),'U2');
  await page.locator('#assign-face').selectOption('front');
  assert.ok(await deviceStart.isDisabled());
  assert.ok(await deviceTrigger.isDisabled());
  assert.equal(await deviceTrigger.innerText(),'No Available Positions');
  await checkValidationAppearance(page,deviceTrigger,page.locator('#rack-assignment-position'),
    {light:'rgb(137, 32, 32)',name:'rack-device-no-position'});

  await page.locator('#assign-face').selectOption('rear');
  assert.ok(await deviceTrigger.isEnabled());
  assert.equal(await deviceTrigger.innerText(),'U2');
  await closeEditor(page);

  await page.evaluate(id=>openAssignDeviceModal(id,2),rackId);
  await page.locator('#assign-device-id').selectOption('mounted');
  await deviceTrigger.waitFor();
  await page.locator('#assign-device-id').selectOption([]);
  assert.ok(await deviceStart.isDisabled());
  assert.ok(await deviceTrigger.isDisabled());
  assert.equal(await deviceTrigger.innerText(),'Select A Device First');
  await page.locator('#assign-device-id').selectOption('mounted');
  assert.ok(await deviceTrigger.isEnabled());
  await closeEditor(page);

  await page.getByRole('button',{name:'Edit rear-shelf',exact:true}).click();
  const form=page.locator('#rack-accessory-form');
  const control=form.getByRole('button',{name:'Start U',exact:true});
  const native=form.locator('[name="startU"]');
  await control.waitFor();
  async function checkStartDescription(selected) {
    const descriptionIds=(await control.getAttribute('aria-describedby')).split(/\s+/);
    assert.equal(descriptionIds.length,2);
    assert.match(descriptionIds[0],/^search-select-value-\d+$/);
    assert.equal(descriptionIds[1],'rack-position-hint');
    assert.equal(await page.locator('#'+descriptionIds[0]).textContent(),selected);
    const count=await native.locator('option:not([value=""])').count();
    assert.ok(count>0);
    assert.equal(await form.locator('#rack-position-hint').textContent(),
      `${count} available starting position${count===1?'':'s'} on the rear face.`);
  }
  await checkStartDescription('U6');
  assert.equal(await control.innerText(),'U6');
  await form.locator('[name="face"]').selectOption('front');
  assert.equal(await native.inputValue(),'');
  assert.ok(await native.isDisabled());
  assert.ok(await control.isDisabled());
  assert.equal(await control.innerText(),'Select Start U...');
  await form.locator('[name="face"]').selectOption('rear');
  assert.ok(await control.isEnabled());
  assert.equal(await control.innerText(),'U6');
  const height=form.locator('[name="heightU"]');
  await height.fill('8');
  await height.dispatchEvent('change');
  assert.ok(await control.isEnabled());
  assert.equal(await native.inputValue(),'');
  assert.equal(await control.innerText(),'Select Start U...');
  assert.match(await form.locator('#rack-position-hint').innerText(),/Choose another Start U/);
  await checkValidationAppearance(page,control,form.locator('#rack-position-hint'),
    {light:'rgb(137, 32, 32)',name:'rack-start-u-reselection'});
  const faceRect=await form.locator('[name="face"]').boundingBox();
  const startRect=await control.boundingBox();
  assert.ok(Math.abs(faceRect.y-startRect.y)<1,'A wrapped Start U error must not move the neighbouring Face control.');
  await submit(page,'#rack-accessory-form');
  const submitError=form.locator('#rack-field-error');
  await submitError.waitFor();
  assert.ok(await form.locator('#rack-position-hint').isHidden(),'Only the submitted field error is visible.');
  assert.ok(await control.evaluate(element=>document.activeElement===element));
  await checkValidationAppearance(page,control,submitError,
    {light:'rgb(137, 32, 32)',name:'rack-start-u-failed-save'});
  await submit(page,'#rack-accessory-form');
  assert.equal(await submitError.count(),1);
  assert.ok(await form.locator('#rack-position-hint').isHidden());
  assert.match(await control.getAttribute('aria-describedby'),/\brack-field-error\b/);

  await height.fill('1');
  await height.dispatchEvent('change');
  await control.press('Enter');
  const search=page.getByRole('searchbox',{name:'Search Start U',exact:true});
  assert.ok(await search.evaluate(field=>document.activeElement===field));
  await search.press('Escape');
  assert.ok(await control.evaluate(button=>document.activeElement===button));
  await control.press('Space');
  await search.fill('U5');
  await search.press('Enter');
  assert.equal(await native.inputValue(),'5');
  assert.equal(await control.innerText(),'U5');
  await checkStartDescription('U5');
  await closeEditor(page);
  assert.deepEqual(savedRecords(await state(page)),before);
  console.log('Rack Start U: enhanced device and accessory controls tracked native selection and availability; accessory name, description and keyboard selection passed.');
}

async function checkPlacement(session, rackId) {
  const layout=layoutSuite({
    face:rackDialog('#rack-accessory-form',{'[name="face"]':{count:1},'#rack-accessory-remove-button':rackAction}),
    'face-error':rackDialog('#rack-field-error',{[startTrigger+':focus[aria-invalid="true"][aria-describedby~="rack-field-error"]']:{count:1},'#rack-field-error':{contrast:true}}),
    device:rackDialog('#rack-placement-form',{'#assign-device-id':{count:1},[rackSelect('#assign-u-start')]:{count:1}}),
    correction:rackDialog('#rack-height-custom',{'#rack-field-error':{count:1,contrast:true}},'cancel-rack-from-device'),
    approval:{root:'#rack-correction-dialog[role="alertdialog"]',required:'[data-action="rack-correction-cancel"]:focus',
      role:'Racks editor',source:'interface/screens/racks.html',rules:()=>({
        '[data-action="rack-correction-cancel"]':rackAction,'[data-action="rack-correction-accept"]':rackAction
      })}
  });
  const {page, context, address} = session;
  // Prepare two pieces of equipment in the new rack using the live Device save operation.
  for (const [id, start] of [['rack-test-moving', 1], ['rack-test-fixed', 5]]) {
    await post(context, address, '/api/devices/create', {record: {
      id, name: id, type: 'Switch', mountType: 'Rack Mounted', status: 'Active',
      rackId, face: 'front', rackUStart: start, rackUEnd: start + 1, rackUHeight: 2,
      location: 'Updated Room', primaryIp: '', typeDetails: {}
    }});
  }
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await openRack(page, rackId);
  const moving = '[data-rack-device="rack-test-moving"]';
  assert.equal(await page.locator(moving).getAttribute('data-rack-span'), '2');
  await page.evaluate(id => openRackSlotPlacementDialog(id, 3), rackId);
  await page.locator('#assign-device-id').selectOption('rack-test-moving');
  assert.ok(await page.locator('#place-height').isDisabled());
  const available = await page.locator('#assign-u-start option').evaluateAll(options => options.map(option => option.value));
  assert.ok(available.includes('3'));
  for (const unavailable of ['4', '5', '6', '12']) assert.ok(!available.includes(unavailable));
  await page.locator('#assign-u-start').selectOption('3');
  await submit(page, '#rack-placement-form');
  await persisted(page, inventory => deviceById(inventory, 'rack-test-moving').rackUStart === 3, 'Place Here saves a two-U device');
  await page.locator(`${moving}[data-rack-drop-u="4"]`).waitFor();
  await dragEquipment(page, moving, '[data-rack-drop-u="9"]');
  await persisted(page, inventory => deviceById(inventory, 'rack-test-moving').rackUStart === 9, 'Device drag');
  await page.locator(`${moving}[data-rack-drop-u="10"]`).waitFor();
  const before = savedRecords(await state(page));
  await dragEquipment(page, moving, '[data-rack-device="rack-test-fixed"]', true);
  await page.waitForFunction(() => /overlaps another device/.test(document.getElementById('toast-message').textContent));
  assert.deepEqual(savedRecords(await state(page)), before);
  await dragEquipment(page, moving, '[data-rack-drop-u="1"]');
  await persisted(page, inventory => deviceById(inventory, 'rack-test-moving').rackUStart === 1, 'Move back after rejection');
  await page.locator(`${moving}[data-rack-drop-u="2"]`).waitFor();
  const beforeFailure = savedRecords(await state(page));
  const saveRoute = '**/api/devices/edit/save';
  await page.route(saveRoute, route => route.fulfill({status: 500, contentType: 'application/json',
    body: JSON.stringify({error: 'Fictional save failure'})}));
  try {
    assert.equal(await page.evaluate(id => moveDeviceToRackPosition('rack-test-moving', id, 9), rackId), false);
    assert.equal(await page.evaluate(() => appState.devices.find(item => item.id === 'rack-test-moving').rackUStart), 1);
    assert.deepEqual(savedRecords(await state(page)), beforeFailure);
  } finally { await page.unroute(saveRoute); }
  await checkHeldPlacementDeparture(page,moving,'[data-rack-drop-u="9"]');
  assert.equal(deviceById(await state(page),'rack-test-moving').rackUStart,9);
  await page.locator('.rack-elev-top [data-action="rack-face-front"]').click();
  await page.locator(`${moving}[data-rack-drop-u="10"]`).waitFor();
  await dragEquipment(page,moving,'[data-rack-drop-u="1"]');
  await persisted(page,inventory=>deviceById(inventory,'rack-test-moving').rackUStart===1,'Return from held movement');
  await page.locator(`${moving}[data-rack-drop-u="2"]`).waitFor();
  // A shelf on the rear must not move to another U when its front position is occupied.
  const shelf = {id: 'rack-test-face-shelf', rackId, type: 'shelf', name: 'Face review shelf',
    face: 'rear', startU: 5, heightU: 1, side: null, portCount: null};
  await post(context, address, '/api/inventory/record/save', {collection: 'rackAccessories', id: shelf.id, record: shelf});
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await openRack(page, rackId, 'rear');
  await page.evaluate(({rackId, shelfId}) => openRackAccessoryEditor(rackId, 5, shelfId), {rackId, shelfId: shelf.id});
  const accessoryForm = '#rack-accessory-form';
  await layout.measure(page,'face');
  assert.equal(await page.locator(`${accessoryForm} [name="startU"]`).inputValue(), '5');
  const beforeShelf = savedRecords(await state(page));
  await page.locator(`${accessoryForm} [name="face"]`).selectOption('front');
  assert.equal(await page.locator(`${accessoryForm} [name="startU"]`).inputValue(), '');
  assert.match(await page.locator('#rack-position-hint').innerText(), /Choose another Start U/);
  await submit(page, accessoryForm);
  assert.equal(await page.locator('#rack-field-error').innerText(),
    'The selected U position is unavailable. Choose another Start U before saving.');
  assert.equal(await page.locator('#rack-position-hint').isHidden(),true);
  const focusedStart = page.locator(startTrigger+':focus');
  assert.equal(await focusedStart.evaluate(button=>button.parentElement.previousElementSibling.name),'startU');
  assert.ok(await page.locator(accessoryForm).isVisible());
  await layout.measure(page,'face-error');
  assert.deepEqual(savedRecords(await state(page)), beforeShelf);
  await page.locator(`${accessoryForm} [name="startU"]`).selectOption('3');
  assert.equal(await page.locator('#rack-field-error').count(),0);
  assert.equal(await page.locator(startTrigger+'[aria-invalid]').count(),0);
  assert.equal(await page.locator(startTrigger+'[aria-describedby~="rack-field-error"]').count(),0);
  await submit(page, accessoryForm);
  await persisted(page, inventory => accessoryById(inventory, shelf.id).face === 'front' &&
    accessoryById(inventory, shelf.id).startU === 3, 'Explicit shelf placement');
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  await post(context, address, '/api/inventory/record/delete', {collection: 'rackAccessories', id: shelf.id, expectedRecord: accessoryById(await state(page), shelf.id)});
  // The same rule applies to vertical 0U rails, even with free alternative positions.
  for (const face of ['front', 'rear']) {
    const rail = {...shelf, id: 'rack-test-face-rail-' + face, name: 'Face review rail', type: 'pdu_vertical',
      face, side: 'left', startU: 1, heightU: 2};
    await post(context, address, '/api/inventory/record/save', {collection: 'rackAccessories', id: rail.id, record: rail});
  }
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await openRack(page, rackId, 'rear');
  await page.evaluate(id => openRackAccessoryEditor(id, 1, 'rack-test-face-rail-rear'), rackId);
  const beforeRail = savedRecords(await state(page));
  await page.locator(`${accessoryForm} [name="face"]`).selectOption('front');
  assert.equal(await page.locator(`${accessoryForm} [name="startU"]`).inputValue(), '');
  assert.match(await page.locator('#rack-position-hint').innerText(), /Choose another Start U/);
  await page.locator(`${accessoryForm} [name="heightU"]`).fill('12');
  await page.locator(`${accessoryForm} [name="heightU"]`).dispatchEvent('change');
  assert.ok(await page.locator(`${accessoryForm} [name="startU"]`).isDisabled());
  await submit(page, accessoryForm);
  assert.ok(await page.locator(accessoryForm).isVisible());
  await closeEditor(page);
  assert.deepEqual(savedRecords(await state(page)), beforeRail);
  for (const face of ['front', 'rear']) {
    const id = 'rack-test-face-rail-' + face;
    await post(context, address, '/api/inventory/record/delete', {collection: 'rackAccessories', id, expectedRecord: accessoryById(await state(page), id)});
  }
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  // The other face is independent, even at the same numbered U.
  await openRack(page, rackId, 'rear');
  assert.equal(await page.locator(moving).count(), 0);
  await page.evaluate(id => openRackSlotPlacementDialog(id, 5), rackId);
  await page.locator('#assign-device-id').selectOption('rack-test-moving');
  await page.locator('#assign-u-start').selectOption('5');
  await layout.measure(page,'device');
  await submit(page, '#rack-placement-form');
  await persisted(page, inventory => deviceById(inventory, 'rack-test-moving').face === 'rear', 'Independent rear placement');
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  // Editing or placing an existing Device must not choose another starting U.
  const beforeFaceEdit = savedRecords(await state(page));
  await page.evaluate(id => openAssignDeviceModal(id, 5, 'rack-test-moving'), rackId);
  await page.locator('#assign-face').selectOption('front');
  const currentStart = page.locator('#assign-u-start');
  const assignmentHint = page.locator('#rack-assignment-position');
  assert.equal(await currentStart.inputValue(), '');
  assert.ok(await assignmentHint.isVisible());
  assert.match(await assignmentHint.innerText(), /Choose another Start U/);
  assert.equal(await currentStart.getAttribute('aria-invalid'), 'true');
  assert.match(await currentStart.getAttribute('aria-describedby'), /rack-assignment-position/);
  assert.equal(await page.locator('form[data-form-action="assign"] [data-form-error]').innerText(), '');
  await submit(page, 'form[data-form-action="assign"]');
  assert.ok(await page.locator('form[data-form-action="assign"]').isVisible());
  assert.deepEqual(savedRecords(await state(page)), beforeFaceEdit);
  await closeEditor(page);
  await page.evaluate(id => openRackSlotPlacementDialog(id, 5), rackId);
  await page.locator('#assign-device-id').selectOption('rack-test-moving');
  await page.locator('#assign-face').selectOption('front');
  assert.equal(await page.locator('#assign-u-start').inputValue(), '');
  await submit(page, '#rack-placement-form');
  assert.ok(await page.locator('#rack-placement-form').isVisible());
  assert.deepEqual(savedRecords(await state(page)), beforeFaceEdit);
  await closeEditor(page);
  await page.evaluate(() => openDeviceModal('rack-test-moving'));
  await page.locator('#device-editor-form').waitFor();
  await page.locator('#dev-rack-face').selectOption('front');
  assert.equal(await page.locator('#dev-rack-u').inputValue(), '');
  assert.match(await page.locator('#dev-rack-range-hint').innerText(), /Choose another Start U/);
  await closeEditor(page);
  assert.deepEqual(savedRecords(await state(page)), beforeFaceEdit);
  await openRack(page, rackId);
  assert.equal(await page.locator(moving).count(), 0);
  // Rack correction must not shorten a rack through its existing equipment.
  await page.evaluate(id => openRackModal(id, true), rackId);
  await page.locator('#rack-height').selectOption('custom');
  await page.locator('#rack-height-custom').fill('4');
  await submit(page, 'form[data-form-action="rack"]');
  assert.match(await page.locator('#rack-field-error').innerText(), /cannot be reduced/);
  await layout.measure(page,'correction');
  assert.equal((await state(page)).racks.find(rack => rack.id === rackId).heightU, 12);
  await page.locator('#rack-height-custom').fill('14');
  await submit(page, 'form[data-form-action="rack"]');
  await layout.measure(page,'approval');
  await page.locator('#rack-correction-dialog [data-action="rack-correction-cancel"]').click();
  assert.equal((await state(page)).racks.find(rack => rack.id === rackId).heightU, 12);
  await submit(page, 'form[data-form-action="rack"]');
  await page.locator('#rack-correction-dialog [data-action="rack-correction-accept"]').click();
  await persisted(page, inventory => inventory.racks.some(rack => rack.id === rackId && rack.heightU === 14), 'Approved rack correction');
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  layout.finish();
}

async function checkAccessories(page, rackId) {
  const layout=layoutSuite({
    horizontal:rackDialog('#rack-placement-form',{'#place-port-count':{count:1},'#place-accessory-name-input':{count:1}}),
    vertical:rackDialog('#rack-accessory-form',{'[name="side"]':{count:1},'[name="pduOutletCount"]':{count:1}}),
    cable:rackDialog('#rack-accessory-form',{'[name="pduOutletCount"]:disabled':{count:0,present:1}})
  });
  await openRack(page, rackId);
  await page.evaluate(id => openRackSlotPlacementDialog(id, 3, 'accessory'), rackId);
  await page.locator('#place-accessory-name-input').fill('Test Patch Panel');
  await page.locator('#place-accessory-type').selectOption('patch');
  await page.locator('#place-port-count').selectOption('48');
  await page.locator('#assign-u-start').selectOption('3');
  await layout.measure(page,'horizontal');
  await submit(page, '#rack-placement-form');
  const saved = await persisted(page, inventory => inventory.rackAccessories.some(item => item.name === 'Test Patch Panel'), 'Horizontal accessory');
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  const panel = saved.rackAccessories.find(item => item.name === 'Test Patch Panel');
  assert.equal(panel.portCount, 48);
  const panelSelector = `[data-rack-accessory="${panel.id}"]`;
  await dragEquipment(page, panelSelector, '[data-rack-drop-u="8"]');
  await persisted(page, inventory => accessoryById(inventory, panel.id).startU === 8, 'Horizontal accessory movement');
  await page.locator(`${panelSelector}[data-rack-drop-u="8"]`).waitFor();
  await page.locator('.vertical-rack-accessory-rail[data-side="left"] [data-action="add-vertical-rack-accessory"]').click();
  const form = '#rack-accessory-form';
  await page.locator(form).waitFor();
  assert.equal(await page.locator('#modal-content h2').innerText(),'Add Vertical Accessory');
  assert.equal(await page.locator('#rail-add-pdu').count(),0);
  assert.equal(await page.locator(`${form} [name="side"]`).inputValue(),'left');
  const type=page.locator(`${form} [name="type"]`),outlets=page.locator(`${form} [name="pduOutletCount"]`);
  assert.deepEqual(await type.locator('option').evaluateAll(es=>es.map(e=>e.value)),['pdu_vertical','cable_vertical']);
  assert.equal(await outlets.inputValue(),'');
  assert.ok(await outlets.isVisible());
  assert.ok(!await outlets.evaluate(e=>e.required));
  await layout.measure(page,'vertical');
  await type.selectOption('cable_vertical');assert.ok(!await outlets.isVisible());assert.ok(await outlets.isDisabled());
  await layout.measure(page,'cable');
  await type.selectOption('pdu_vertical');await outlets.fill('8');
  await page.locator(`${form} [name="name"]`).fill('Test Vertical PDU');
  await page.keyboard.press('Escape');
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  assert.equal(await page.locator(`${form} [name="name"]`).inputValue(), 'Test Vertical PDU');
  assert.equal(await outlets.inputValue(),'8');
  await page.locator(`${form} [name="heightU"]`).fill('3');
  await page.locator(`${form} [name="heightU"]`).dispatchEvent('change');
  await page.locator(`${form} [name="startU"]`).selectOption('1');
  await submit(page, form);
  const withRail = await persisted(page, inventory => inventory.rackAccessories.some(item => item.name === 'Test Vertical PDU'), 'Vertical accessory');
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  const rail = withRail.rackAccessories.find(item => item.name === 'Test Vertical PDU');
  assert.equal(rail.pduOutletCount,8);
  await dragEquipment(page, `[data-vertical-accessory="${rail.id}"]`, '.vertical-rack-accessory-rail[data-side="right"]', false, true);
  await persisted(page, inventory => accessoryById(inventory, rail.id).side === 'right', 'Vertical rail movement');
  const mounted=page.locator(`.vertical-rack-accessory-rail[data-side="right"] [data-vertical-accessory="${rail.id}"]`);
  await mounted.waitFor();
  assert.equal(accessoryById(await state(page),rail.id).pduOutletCount,8);
  await mounted.click();
  assert.equal(await outlets.inputValue(),'8');
  await outlets.fill('12');
  await submit(page,form);
  await persisted(page,inventory=>accessoryById(inventory,rail.id).pduOutletCount===12,'Edited PDU outlet count');
  await page.locator('#modal-container').waitFor({state:'hidden'});
  layout.finish();
  return {panel, rail:accessoryById(await state(page),rail.id)};
}

async function checkVerticalPduDrag(session) {
  const layout=layoutSuite({
    existing:{role:'Racks editor',root:'#modal-content',source:'interface/application.js',cap:580,
      required:'#vertical-pdu-placement',rules:width=>({
        '.device-review-field:has(#rail-pdu-device)':{css:{gridColumnStart:'1',gridColumnEnd:'-1'}},
        '#rail-pdu-device,#rail-pdu-side,#rail-pdu-start,#rail-pdu-span,#rail-pdu-face':{count:5},
        '[type="submit"]':{count:1,text:'Save Placement',...(width<=700?{min:{height:44}}:{})},
        '[data-action="close-modal"]':{count:1,text:'Cancel',...(width<=700?{min:{height:44}}:{})},
        '#rail-pdu-unmount':rackAction
      })}
  });
  const {page,context,address}=session;
  const rackId='rack-b', id='drag-vertical-pdu';
  const record={id,name:'Fictional Vertical PDU Device',type:'PDU',status:'Active',
    location:'Second Rack Room',primaryIp:'',mountType:'Rack Mounted',rackId,
    pduMountingOrientation:'Vertical (0U)',face:'front',rackSide:'left',
    rackUStart:7,rackUHeight:3,rackUEnd:9,typeDetails:{pduType:'Metered'}};
  const cable={id:'drag-rail-cable',name:'Fictional Rail Cable',type:'cable_vertical',
    rackId,face:'front',side:'right',startU:1,heightU:5};
  await post(context,address,'/api/devices/create',{record});
  await post(context,address,'/api/inventory/record/save',{collection:'rackAccessories',id:cable.id,record:cable});
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await openRack(page,rackId);
  await page.evaluate(({rackId,id})=>openVerticalPduEditor(rackId,'left',id),{rackId,id});
  await page.locator('#vertical-pdu-placement').waitFor();
  await layout.measure(page,'existing');
  await page.locator('#vertical-pdu-placement [data-action="close-modal"]').click();
  await page.locator('#modal-container').waitFor({state:'hidden'});
  const source='[data-vertical-pdu-device="drag-vertical-pdu"]';
  const rail=side=>'.vertical-rack-accessory-rail[data-side="'+side+'"]';
  const central=()=>page.evaluate(rackId=>{
    const rack=appState.racks.find(r=>r.id===rackId);
    return ['front','rear'].map(face=>getOccupiedRackUnits(rack,face));
  },rackId);
  const before=savedRecords(await state(page)), usage=await central();
  assert.equal(await page.locator(source).count(),1);
  await dragEquipment(page,source,rail('right'),true,true);
  await page.waitForFunction(()=>/side rail is occupied/.test(document.getElementById('toast-message').textContent));
  assert.deepEqual(savedRecords(await state(page)),before);
  const response=page.waitForResponse(r=>r.url()===address+'/api/devices/edit/save'&&r.request().method()==='POST');
  const preview=await dragEquipment(page,source,rail('right'),false,true,0.75);
  const movedResponse=await response;
  assert.equal(movedResponse.status(),200,await movedResponse.text());
  const [,start,end]=preview.label.match(/U(\d+)–U(\d+)/).map(Number);
  const moved=await persisted(page,s=>deviceById(s,id).rackSide==='right','Vertical Device drag');
  await page.locator(rail('right')+' '+source).waitFor();
  assert.equal(deviceById(moved,id).rackUStart,start);
  assert.equal(deviceById(moved,id).rackUEnd,end);
  assert.equal(deviceById(moved,id).rackUHeight,3);
  assert.equal(deviceById(moved,id).location,record.location);
  assert.equal(deviceById(moved,id).pduMountingOrientation,record.pduMountingOrientation);
  assert.equal(moved.devices.filter(d=>d.id===id).length,1);
  assert.deepEqual(moved.rackAccessories,before.rackAccessories);
  assert.deepEqual(await central(),usage);
  // A rejected persistence operation must restore the original Device placement.
  const beforeFailure=savedRecords(await state(page)), saveRoute='**/api/devices/edit/save';
  await page.route(saveRoute,route=>route.fulfill({status:500,contentType:'application/json',
    body:JSON.stringify({error:'Fictional vertical Device save failure'})}));
  try{
    const cancelled=page.waitForResponse(r=>r.url()===address+'/api/devices/edit/cancel'&&r.request().method()==='POST');
    await dragEquipment(page,source,rail('left'),false,true);
    assert.equal((await cancelled).status(),200);
    await page.waitForFunction(id=>appState.devices.find(d=>d.id===id).rackSide==='right',id);
    assert.deepEqual(savedRecords(await state(page)),beforeFailure);
    assert.equal(await page.locator(rail('right')+' '+source).count(),1);
    assert.deepEqual(await central(),usage);
  }finally{await page.unroute(saveRoute);}
  await checkHeldPlacementDeparture(page,source,rail('left'),true);
  const final=await state(page);
  assert.equal(deviceById(final,id).rackSide,'left');
  assert.deepEqual(final.rackAccessories,before.rackAccessories);
  assert.deepEqual(await central(),usage);
  console.log('Held vertical Device placement preserved the newer Rack face and focus.');
  console.log('#573 vertical PDU drag: occupied rail rejection, persisted opposite-side move, exact preview range, failed-save rollback, unchanged accessory count and central capacity passed.');
  layout.finish();
}

async function checkWrappedRackTabs(page){
  const strip=page.getByRole('tablist',{name:'Selected rack sections'});
  for(const theme of ['light','dark']){
    await page.evaluate(value=>caffootSetTheme(value),theme);
    for(const width of [1440,390,320]){
      await page.setViewportSize({width,height:width===1440?950:844});
      const geometry=await strip.evaluate(el=>{
        const bounds=el.getBoundingClientRect();
        const tabs=[...el.querySelectorAll('[role="tab"]')].map(tab=>{
          const b=tab.getBoundingClientRect();
          return {label:tab.textContent.trim(),width:b.width,height:b.height,top:b.top,fits:b.left>=bounds.left-1&&b.right<=bounds.right+1};
        });
        return {tabs,stripWidth:bounds.width,rows:new Set(tabs.map(tab=>Math.round(tab.top))).size,overflow:el.scrollWidth-el.clientWidth};
      });
      assert.equal(geometry.tabs.length,3);
      assert.ok(geometry.tabs.every(tab=>tab.fits)&&geometry.overflow<=1,JSON.stringify({width,theme,geometry}));
      // Three 90px tab bases and two gaps fit at 390px. The last tab wraps at 320px.
      assert.equal(geometry.rows,width===320?2:1,JSON.stringify({width,theme,geometry}));
      assert.deepEqual(geometry.tabs.map(tab=>tab.label),['Rack View','Equipment','Rack Settings']);
      if(width!==1440){
        assert.equal(geometry.tabs[0].top,geometry.tabs[1].top,JSON.stringify({width,theme,geometry}));
        assert.equal(geometry.tabs[2].top>geometry.tabs[1].top,width===320,JSON.stringify({width,theme,geometry}));
        assert.ok(geometry.tabs.every(tab=>tab.width>=90),JSON.stringify(geometry));
      }
      if(width!==1440)assert.ok(geometry.tabs.every(tab=>tab.height>=44),JSON.stringify(geometry));
      if(width===390||width===320){
        const tabs=strip.getByRole('tab');
        const expectSelectedAndFocused=async(index)=>{
          const tab=tabs.nth(index);
          await page.waitForFunction(position=>{
            const buttons=[...document.querySelectorAll('.rack-subtabs [role="tab"]')];
            return buttons[position]===document.activeElement &&
              buttons.every((button,i)=>button.tabIndex===(i===position?0:-1) &&
                button.getAttribute('aria-selected')===String(i===position));
          }, index);
          assert.ok(await tab.evaluate(el=>el===document.activeElement));
        };
        const equipment=tabs.nth(1);
        await equipment.focus();
        await expectSelectedAndFocused(1);
        await page.keyboard.press('Tab');
        assert.equal(await strip.evaluate(element=>element.contains(document.activeElement)),false);
        await page.keyboard.press('Shift+Tab');
        await expectSelectedAndFocused(1);
        await page.keyboard.press('ArrowRight');
        await expectSelectedAndFocused(2);
        await page.keyboard.press('Home');
        await expectSelectedAndFocused(0);
        await page.keyboard.press('End');
        await expectSelectedAndFocused(2);
        await page.keyboard.press('ArrowLeft');
        await expectSelectedAndFocused(1);
      }
    }
  }
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(()=>caffootSetTheme('light'));
}

async function checkRackNavigation(page, rackId) {
  const before = savedRecords(await state(page));
  await page.locator('[data-action="select-rack-section"][data-section-tab="accessories"]').click();
  const directory = page.locator(`[data-action="open-rack-equipment"][data-id="${rackId}"]`);
  assert.ok(await directory.getByText('2 accessories · 1 vertical accessory',{exact:true}).isVisible());
  await directory.click();
  await page.waitForFunction(() => activeRackTab === 'equipment');
  // The hidden rack elevation also contains this name; check the Equipment tab.
  const panel = page.locator('section[aria-label="Mounted equipment"]');
  await panel.getByRole('cell', {name: 'Test Patch Panel', exact: true}).waitFor({state: 'visible'});
  await checkWrappedRackTabs(page);
  await page.locator('[data-action="select-rack-tab"][data-tab="settings"]').click();
  await page.waitForFunction(() => activeRackTab === 'settings');
  await page.locator('[data-action="select-rack-tab"][data-tab="view"]').click();
  await page.locator('.rack-elevation').waitFor();
  assert.deepEqual(savedRecords(await state(page)), before);
}

async function checkRackViewport({page,context,address}) {
  for(const heightU of [12,18]) {
    const record={id:'viewport-'+heightU,name:'Fictional '+heightU+'U Cabinet',heightU,location:'Office'};
    await post(context,address,'/api/inventory/record/save',{collection:'racks',id:record.id,record});
  }
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  for(const [width,height] of [[1440,950],[1280,800],[390,844]])for(const theme of ['light','dark'])for(const face of ['front','rear'])for(const units of [12,18,42]) {
    await page.setViewportSize({width,height});await page.evaluate(theme=>caffootSetTheme(theme),theme);
    await openRack(page,units===42?'rack-0':'viewport-'+units,face);
    const pane=page.locator('[data-rack-scroll="true"]');
    const metrics=await pane.evaluate(e=>({height:e.clientHeight,content:e.scrollHeight,max:parseFloat(getComputedStyle(e).maxHeight),overflow:e.dataset.rackScrollable,below:e.dataset.moreBelow,unit:e.querySelector('.rack-empty')?.getBoundingClientRect().height}));
    assert.ok(Math.abs(metrics.max-Math.max(width<=700?310:350,height-48))<0.01,'Viewport maximum allows only sub-pixel engine rounding');
    assert.ok(metrics.height<=metrics.max+1);assert.equal(metrics.unit,40);
    assert.equal(metrics.overflow,String(metrics.content-metrics.height>3));
    if(units===12 || (units===18&&height===950))assert.ok(metrics.content<=metrics.height+1,'Short elevation fits naturally');
    if(units===42)assert.equal(metrics.overflow,'true');
    await pane.focus();await page.keyboard.press('End');
    await page.waitForFunction(()=>{const e=document.querySelector('[data-rack-scroll="true"]');return e.scrollHeight-e.clientHeight-e.scrollTop<1&&e.dataset.moreBelow==='false';});
    assert.equal(await pane.getAttribute('data-more-below'),'false');
    const scroll=await pane.evaluate(e=>e.scrollTop);
    await page.evaluate(()=>renderRackViewPreservingScrollPosition());
    assert.ok(Math.abs(await pane.evaluate(e=>e.scrollTop)-scroll)<=1);
    console.log('Rack viewport',JSON.stringify({width,viewportHeight:height,theme,face,units,...metrics}));
  }
  // Exercise the existing drag listener at the viewport intersection, not just the pane's off-screen bottom.
  await page.setViewportSize({width:1440,height:950});await openRack(page,'rack-0');
  await page.evaluate(()=>{
    const pane=document.querySelector('[data-rack-scroll="true"]');
    window.scrollTo(0,Math.max(0,pane.getBoundingClientRect().top+scrollY-180));pane.scrollTop=200;
  });
  const pane=page.locator('[data-rack-scroll="true"]');
  const before=await pane.evaluate(e=>e.scrollTop);
  await page.evaluate(()=>{
    const pane=document.querySelector('[data-rack-scroll="true"]'),source=document.querySelector('[data-rack-device]');
    const box=pane.getBoundingClientRect(),from=source.getBoundingClientRect();
    window.rackViewportTransfer=new DataTransfer();
    source.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:window.rackViewportTransfer,clientX:from.x+20,clientY:from.y+5}));
    pane.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:window.rackViewportTransfer,clientX:box.x+box.width/2,clientY:Math.min(box.bottom,innerHeight-24)-5}));
  });
  await page.waitForFunction(before=>document.querySelector('[data-rack-scroll="true"]').scrollTop>before+20,before);
  await page.evaluate(()=>{
    const pane=document.querySelector('[data-rack-scroll="true"]'),box=pane.getBoundingClientRect();
    stopRackDragAutoScroll();pane.scrollTop=300;
    pane.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:window.rackViewportTransfer,clientX:box.x+box.width/2,clientY:Math.max(box.top,0)+5}));
  });
  await page.waitForFunction(()=>document.querySelector('[data-rack-scroll="true"]').scrollTop<280);
  await page.evaluate(()=>{
    document.querySelector('[data-rack-device]').dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:window.rackViewportTransfer}));delete window.rackViewportTransfer;
  });
  // A narrower height recalculates the overflow cue, and browser clamping remains intact.
  await openRack(page,'viewport-18');await page.setViewportSize({width:1440,height:700});
  await page.waitForFunction(()=>document.querySelector('[data-rack-scroll="true"]').dataset.rackScrollable==='true');
  await page.setViewportSize({width:1440,height:950});
  await page.waitForFunction(()=>document.querySelector('[data-rack-scroll="true"]').dataset.rackScrollable==='false');
  console.log('Rack viewport and native drag autoscroll: bottom/top visible boundaries, resize, U1 keyboard and scroll preservation passed');
}

// The page can fit while the selector still crosses the card edge.
async function checkRackFaceControls(page) {
  for (const [width, height] of [[320, 700], [390, 844], [420, 844], [421, 844], [1440, 950]]) {
    await page.setViewportSize({width, height});
    for (const theme of ['light', 'dark']) {
      await page.evaluate(value => caffootSetTheme(value), theme);
      for (const tab of ['equipment', 'view']) {
        await page.locator(`[data-action="select-rack-tab"][data-tab="${tab}"]`).click();
        const group = page.locator(tab === 'equipment' ? '.rack-card-head .rack-face-control' : '.rack-elev-top .rack-face-control');
        await group.waitFor();
        await group.scrollIntoViewIfNeeded();
        const context = `${tab} ${width}px ${theme}`;
        for (const face of ['rear', 'front']) {
          const button = group.locator(`[data-action="rack-face-${face}"]`);
          const layout = await group.evaluate(control => {
            const header = control.parentElement.getBoundingClientRect();
            const box = control.getBoundingClientRect();
            const heading = control.previousElementSibling.getBoundingClientRect();
            const buttons = [...control.querySelectorAll('button')].map(button => {
              const r = button.getBoundingClientRect();
              return {label: button.innerText, fits: r.left >= box.left && r.right <= box.right &&
                r.top >= box.top && r.bottom <= box.bottom && button.scrollWidth <= button.clientWidth,
                reachable: button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))};
            });
            return {buttons, pageWidth: document.documentElement.scrollWidth,
              available: document.documentElement.getBoundingClientRect().width, viewport: innerWidth,
              inside: box.left >= header.left && box.right <= header.right && box.top >= header.top &&
                box.bottom <= header.bottom && box.left >= 0 && box.right <= innerWidth &&
                box.top >= 0 && box.bottom <= innerHeight,
              below: box.top >= heading.bottom, beside: box.left >= heading.right};
          });
          const detail = context + ' ' + JSON.stringify(layout);
          assert.equal(layout.viewport, width, detail);
          assert.equal(layout.pageWidth, layout.available, detail);
          assert.ok(layout.inside && layout.buttons.every(b => b.fits && b.reachable), detail);
          assert.deepEqual(layout.buttons.map(b => b.label), ['Front', 'Rear'], detail);
          if (width <= 420) assert.ok(layout.below, detail);
          if (width === 1440 || (tab === 'equipment' && width === 421)) assert.ok(layout.beside, detail);
          if (face === 'rear') await button.click();
          else await button.press('Enter');
          await group.locator(`.${face}[aria-pressed="true"]:focus`).waitFor();
          assert.equal(await group.locator('[aria-pressed="true"]').count(), 1, context);
          if (face === 'front') {
            assert.ok(await button.evaluate(b => b.matches(':focus-visible') &&
              getComputedStyle(b).outlineStyle === 'solid' && parseFloat(getComputedStyle(b).outlineWidth) >= 2), context);
          }
        }
      }
    }
  }
}

// Check the full Rack page, not the intentionally scrollable elevation or table.
async function checkRackLayout(session) {
  const {page,context,address}=session;
  await checkRackViewport(session);
  // Reproduce #526 with the original 42U demonstration inventory and accessory contents.
  const rackId = 'rack-0';
  for (const face of ['front', 'rear']) for (const accessory of [
    {id: 'horizontal-', name: 'Fictional Panel', type: 'blank', heightU: 2, startU: 30},
    {id: 'vertical-', name: 'Fictional 0U', type: 'pdu_vertical', heightU: 8, startU: 10, side: 'left'},
    {id: 'right-', name: 'Fictional Right PDU', type: 'pdu_vertical', heightU: 4, startU: 26, side: 'right'},
    {id: 'blocker-', name: 'Fictional Rail Blocker', type: 'cable_vertical', heightU: 8, startU: 30, side: 'left'}
  ]) {
    const record = {...accessory, id: accessory.id + face, rackId, face};
    await post(context, address, '/api/inventory/record/save', {collection: 'rackAccessories', id: record.id, record});
  }
  const inventory = await state(page);
  assert.equal(inventory.racks.find(rack => rack.id === rackId).heightU, 42);
  assert.equal(inventory.rackAccessories.filter(accessory => accessory.rackId === rackId).length, 8);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.addStyleTag({content: '*,*::before,*::after{animation:none!important;transition:none!important}'});
  const overflowing = [];
  for (const [width, height] of [[1440, 950], [1280, 800], [390, 844], [320, 700]]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({width, height});
    await page.evaluate(theme => caffootSetTheme(theme), theme);
    for (const face of ['front', 'rear']) {
      await openRack(page, rackId, face);
      for (const side of ['left', 'right']) {
        await page.locator(`.rack-side-rail[data-side="${side}"] .rail-add`).hover({position: {x: 10, y: 5}});
      }
      const result = await page.evaluate(() => {
        const width = innerWidth, scrollWidth = document.documentElement.scrollWidth;
        const button = document.querySelector('.racks-header-actions button');
        const header = button.closest('.header');
        const contained = button.getBoundingClientRect().right <= header.getBoundingClientRect().right;
        const outside = scrollWidth > width ? [...document.body.querySelectorAll('*')].filter(element => {
          const bounds = element.getBoundingClientRect();
          if (!bounds.width || bounds.right <= width) return false;
          for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
            if (getComputedStyle(parent).overflowX !== 'visible' && parent.getBoundingClientRect().right <= width) return false;
          }
          return true;
        }).map(element => {
          const bounds = element.getBoundingClientRect(), style = getComputedStyle(element);
          return {element: element.tagName, id: element.id, classes: element.getAttribute('class'),
            right: bounds.right, width: bounds.width, minWidth: style.minWidth,
            display: style.display, columns: style.gridTemplateColumns, overflowX: style.overflowX};
        }).sort((a, b) => b.right - a.right).slice(0, 15) : [];
        return {width, scrollWidth, outside, headerWrap: getComputedStyle(header).flexWrap, contained};
      });
      console.log('Rack layout:', JSON.stringify({rackId, height, theme, face, ...result}));
      assert.equal(result.headerWrap, width <= 360 ? 'wrap' : 'nowrap', 'Rack header wrapping breakpoint');
      if (width <= 360) assert.ok(result.contained, 'Add Rack must fit inside the Rack header');
      if (result.scrollWidth > result.width) overflowing.push({width, theme, face, scrollWidth: result.scrollWidth});
      // The rack is dark in both themes; action buttons themselves have light fills.
      // Require real focus on each fixture; painted contrast is checked independently.
      const focusTargets = [
        ['.rack-empty-state', 'rgb(255, 255, 255)', '3px', '-3px'],
        ['.rack-side-rail[data-side="left"] .rail-add', 'rgb(255, 255, 255)', '3px', '-3px'],
        ['.rack-side-rail[data-side="right"] .rail-add', 'rgb(255, 255, 255)', '3px', '-3px'],
        ['.rack-vertical-accessory-placed:not(.cable)', 'rgb(255, 255, 255)', '3px', '-4px'],
        ['.rack-vertical-accessory-placed.cable', 'rgb(255, 255, 255)', '3px', '-4px'],
        ['[data-rack-accessory="horizontal-' + face + '"] .rack-actions button[data-action="edit-rack-accessory"]', 'rgb(20, 43, 67)', '2px', '-2px'],
        ['[data-rack-accessory="horizontal-' + face + '"] .rack-actions button[data-action="delete-rack-accessory"]', 'rgb(20, 43, 67)', '2px', '-2px']
      ];
      for (const [selector, color, outlineWidth, offset] of focusTargets) {
        const target = page.locator(selector).first();
        await page.keyboard.press('Tab');
        await target.focus();
        const cue = await target.evaluate(element => {
          const style = getComputedStyle(element);
          return {active: document.activeElement === element && element.matches(':focus-visible'),
            color: style.outlineColor, width: style.outlineWidth, offset: style.outlineOffset, style: style.outlineStyle,
            placedRim: element.matches('.rack-vertical-accessory-placed') ? style.borderTopColor : null};
        });
        assert.deepEqual(cue, {active: true, color, width: outlineWidth, offset, style: 'solid',
          placedRim: selector.startsWith('.rack-vertical-accessory-placed') ? 'rgba(0, 0, 0, 0)' : null},
          `Rack keyboard focus ${selector}, ${width}px ${theme} ${face}`);
      }
    }
  }
  const header = page.locator('.section-page-header > .header').filter({has: page.locator('.racks-header-actions')});
  for (const [width, wrap] of [[360, 'wrap'], [361, 'nowrap']]) {
    await page.setViewportSize({width, height: 700});
    assert.equal(await header.evaluate(element => getComputedStyle(element).flexWrap), wrap, `Rack header at ${width}px`);
  }
  await openRack(page, rackId);
  await checkRackFaceControls(page);
  await page.setViewportSize({width: 1440, height: 950});
  await page.evaluate(() => caffootSetTheme('light'));
  await openRack(page, rackId);
  assert.deepEqual(overflowing, [], 'Full Rack page must fit the viewport');

  // Check the Equipment editor as well as Rack View. Focus alone can pass behind another layer.
  await page.getByRole('tab', {name: 'Equipment', exact: true}).click();
  const trigger = page.locator('#rack-accessory-remove-button');
  const name = page.locator('#rack-accessory-form [name="name"]');
  const before = savedRecords(await state(page));
  const equipment = page.locator('section[aria-label="Mounted equipment"]');
  for (const id of ['horizontal-front', 'vertical-front', 'blocker-front']) {
    await equipment.locator(`[data-action="edit-rack-accessory"][data-id="${id}"]`).click();
    await trigger.click();
    assert.equal(await page.locator('#remove-confirm strong').innerText(), accessoryById(before, id).name);
    await page.locator('#remove-cancel').click();
    assert.ok(await trigger.evaluate(button => document.activeElement === button));
    if (id !== 'blocker-front') await closeEditor(page);
  }
  // Keep the cable manager draft first, then explicitly discard it to finish removal.
  await name.fill('Unsaved cable manager');
  for (const action of ['Keep Editing', 'Discard Changes']) {
    await trigger.click();
    await page.locator('#remove-accept').click();
    await page.getByRole('button', {name: action, exact: true}).click();
    if (action === 'Keep Editing') {
      assert.equal(await name.inputValue(), 'Unsaved cable manager');
      assert.deepEqual(savedRecords(await state(page)), before);
    }
  }
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  const after = await state(page);
  assert.deepEqual(after.rackAccessories, before.rackAccessories.filter(item => item.id !== 'blocker-front'));
  assert.deepEqual(after.devices, before.devices);
  assert.deepEqual(after.racks, before.racks);

  // A change after opening the confirmation must protect the newer record and leave the editor open.
  const pdu = accessoryById(after, 'vertical-front');
  await equipment.locator(`[data-action="edit-rack-accessory"][data-id="${pdu.id}"]`).click();
  await trigger.click();
  await post(context, address, '/api/inventory/record/save', {
    collection: 'rackAccessories', id: pdu.id, expectedRecord: pdu, record: {...pdu, name: 'Updated PDU'}
  });
  const updated = savedRecords(await state(page));
  const response = page.waitForResponse(reply => reply.url() === address + '/api/inventory/record/delete');
  await page.locator('#remove-accept').click();
  assert.equal((await response).status(), 409);
  await page.waitForFunction(() => document.activeElement.id === 'rack-accessory-remove-button');
  assert.equal(await name.inputValue(), pdu.name);
  assert.deepEqual(savedRecords(await state(page)), updated);
}

// Check the actual saved graph and local files, including a peer in a different Location.
async function checkConnectedInstallation({page,context,address}) {
  const create=async(id,name,type,typeDetails,changes={},location='Office',fields={})=>{
    const revisions=(await state(page)).deviceRevisions;
    await post(context,address,'/api/devices/create',{record:{id,name,type,typeDetails,status:'Active',
      mountType:type==='Access Point'?'Ceiling Mounted':'On A Desk',location,primaryIp:'',...fields},connections:{revisions,...changes}});
  };
  const network=(device,number)=>({device,number,kind:'network'});
  const supply=(device,number)=>({device,number,kind:'powerOutput'});
  const input=(device,number)=>({device,number,kind:'powerInput'});
  const link=(source,target,poe=false)=>({source,target,poe,kind:target.kind==='powerInput'?'power':'network'});
  await post(context,address,'/api/ipam/subnets/save',{changes:[{collection:'vlans',id:'uplink',expected:null,
    record:{id:'uplink',name:'Engineering',vlanId:183}}],expectedVlans:[]});
  await create('battery','Office UPS','UPS',{powerOutlets:5,powerInputCount:1},
    {links:[link({location:'Office',kind:'wallPower',label:'A-01',create:true},input('battery',1))]});
  await post(context,address,'/api/inventory/device-catalogue/change',{kind:'location',operation:'add',
    oldName:'',newName:'Plant Room',expectedDevices:[],expectedRacks:[]});
  const wall={location:'Plant Room',kind:'wallPower'};
  await create('reserve','Reserve UPS','UPS',{powerOutlets:3,powerInputCount:2},
    {links:[link(wall,input('reserve',1)),link(wall,input('reserve',2))]});
  for(const id of ['Mail','Print'])
    await create(id,id+' VM','Server - Virtual',{}, {},'Server Room',
      {virtualHostId:'visual-device-0',status:'Powered On',isVirtual:true,mountType:'Not Applicable'});
  await create('edge','Office Switch','Switch',{portCount:8,powerInputCount:1},{
    links:[link(supply('battery',2),input('edge',1))],memberships:[{port:network('edge',3),native:'uplink',tags:[]},
      {port:network('edge',6),native:'uplink',tags:[]}]});
  await create('ap','Studio AP','Access Point',{},
    {links:[link(network('edge',3),{device:'ap',kind:'network',label:'Ethernet'},true)]},'Server Room');
  await create('archive','Archive NAS','NAS',{powerInputCount:1},{
    links:[link(network('edge',5),{device:'archive',kind:'network',label:'LAN 1'}),link(supply('battery',3),input('archive',1))],
    dependencies:[{device:'archive',provider:'edge',category:'Network Infrastructure'},
      {device:'edge',provider:'archive',category:'Storage'}]});
  const before=await state(page);
  const nav=page.locator('[data-action="tab-topology"]');
  if(!await nav.isVisible())await page.locator('[data-action="toggle-nav-group"][data-group="it"]').click();
  await nav.click();
  const root=page.locator('.topology'),canvas=root.locator('.topology-canvas');
  await canvas.waitFor();
  const drawing=await canvas.innerText();
  for(const text of ['Legacy-Test-01','Hosts VM','Office UPS','Port 3','Studio AP','Engineering','Depends On'])
    assert.ok(drawing.includes(text),text);
  assert.equal(await canvas.locator('[data-id="edge"]').count(),1);
  assert.equal(await canvas.locator('[points*="NaN"],img[src=""]').count(),0);
  assert.equal(await canvas.locator('.topology-node').filter({hasText:'Socket Not Recorded'}).count(),2);
  // Exercise the same projection with two recorded services, a ring, two feeds and a separate pair.
  const overall=await page.evaluate(()=>{
    const graph=topology.project({view:'Overall'});
    const add=(id,type)=>graph.nodes.push({id:'d:'+id,device:id,label:id,row:{type}});
    const join=(a,b,kind='network')=>graph.edges.push({source:'d:'+a,target:'d:'+b,kind,label:kind});
    const original=advancedInventory.devices;
    try{
      advancedInventory.devices={...original};
      for(const gateway of ['primary','secondary']){
        add(gateway,'Router');
        advancedInventory.devices[gateway]={wanConnections:[{role:gateway,provider:gateway+' ISP'}]};
        join(gateway,'edge');
      }
      add('guest','Firewall');
      advancedInventory.devices.guest={wanConnections:[{provider:'Virtual WAN'}]};
      join('visual-device-0','guest','hosting');
      add('access','Switch');
      join('primary','access');
      join('edge','access');
      join('reserve','access','power');
      join('battery','access','power');
      add('isolated','Switch');
      add('storage','NAS');
      join('isolated','storage');
      const wireless={id:'wireless-example',name:'Wireless Example',type:'Laptop',typeDetails:{networkConnection:'Wi-Fi'}};
      appState.devices.push(wireless);
      const wifi=topology.project({view:'Overall'});
      const client='d:'+wireless.id;
      const drawn=topology.layout(wifi);
      const expected=graph.edges.length;
      const {nodes,edges}=topology.layout(graph);
      const at=id=>nodes.find(node=>node.id===id);
      return {
        wifi:drawn.groups.some(group=>group.label==='Wi-Fi Devices')&&
          drawn.edges.filter(edge=>edge.target===client).map(edge=>edge.source),
        dimensions:new Set(nodes.filter(n=>n.device).map(n=>n.width+'x'+n.height)).size,
        clear:nodes.every((a,i)=>nodes.slice(i+1).every(b=>a.x+a.width<=b.x||b.x+b.width<=a.x||
          a.y+a.height<=b.y||b.y+b.height<=a.y)),
        ranked:['primary','secondary'].every(id=>at('wan:d:'+id).y<at('d:'+id).y&&at('d:'+id).y<at('d:edge').y)&&
          at('wan:d:guest').level===0&&at('d:guest').y>at('d:visual-device-0').y&&
          at('d:visual-device-0').y<at('d:Mail').y&&at('d:isolated').y<at('d:storage').y,
        retained:edges.length===expected+3&&edges.every(e=>e.route.length>=2)&&
          edges.filter(e=>e.kind==='power'&&e.target==='d:access').length===2&&
          edges.filter(e=>e.source==='d:isolated'||e.target==='d:isolated').length===1
      };
    }finally{
      advancedInventory.devices=original;
      if(appState.devices.at(-1)?.id==='wireless-example')appState.devices.pop();
    }
  });
  assert.deepEqual(overall,{wifi:['wifi'],dimensions:1,clear:true,ranked:true,retained:true});
  // Compare the read-only projection with the saved Device Details renderer for each placement.
  const art=await page.evaluate(()=>{
    const fixtures=[];
    const add=(type,mountType,typeDetails={},extra={})=>{
      const id='art-'+fixtures.length;
      fixtures.push({id,name:id,type,mountType,typeDetails,...extra});
    };
    for(const [type,mounts] of Object.entries(deviceHardwarePolicy.placements))
      for(const mount of mounts)add(type,mount);
    for(const [type,profile] of Object.entries(deviceTypeProfiles))
      for(const mount of profile.placements)add(type,mount,{poeChannelCount:4,powerInputCount:1});
    for(const cameraType of ['Bullet Camera','Dome Camera','Turret Camera','PTZ Camera'])
      for(const mount of deviceHardwarePolicy.placements['IP Camera'])add('IP Camera',mount,{cameraType});
    const desktop=fixtures.length;
    add('IP Phone','On A Desk',{ipPhoneType:'Desktop'});
    const mobile=fixtures.length;
    add('IP Phone','Not Applicable',{ipPhoneType:'Mobile',powerInput:'Battery'});
    const unknown=fixtures.length;
    add('IP Phone','Unknown');
    add('Printer','On A Desk',{printerType:'Label Printer'});
    add('Printer','Floor Standing',{printerType:'Multifunction'});
    add('Scanner','Not Applicable',{scannerType:'Handheld'});
    add('Other','Unknown');
    add('','Unknown');
    for(const orientation of ['Horizontal','Vertical (0U)'])
      add('PDU','Rack Mounted',{pduOutletCount:12},{pduMountingOrientation:orientation});
    for(const [model,portCount] of [['USW-16-POE',18],['USW-24-POE',26],['USW-48-POE',52],['USW-Flex-Mini',5]])
      add('Switch',portCount===5?'On A Desk':'Rack Mounted',{portCount},{model,manufacturer:'Ubiquiti',rackUHeight:1});
    add('UPS','Rack Mounted',{powerOutlets:8},{model:'UPS-2U-US',manufacturer:'Ubiquiti',rackUHeight:2});
    add('__caffoot_builtin_nvr__','Rack Mounted',{portCount:2},{model:'UNVR-G2',manufacturer:'Ubiquiti',rackUHeight:1});
    add('__caffoot_builtin_drive_array__','Rack Mounted',{driveBayCount:24},
      {model:'ThinkSystem DE4000F',manufacturer:'Lenovo',rackUHeight:2});
    const length=appState.devices.length;
    try{
      appState.devices.push(...fixtures);
      const nodes=new Map(topology.project({view:'Overall'}).nodes.map(node=>[node.device,node.graphic]));
      const expected=fixtures.map(row=>{
        const descriptor=savedEquipmentDescriptor(row);
        return descriptor?caffootEquipmentPreview.drawing(descriptor,false):{svg:null};
      });
      const mismatch=fixtures.filter((row,i)=>nodes.get(row.id)!==expected[i].svg);
      return {mismatch,keys:[...new Set(expected.map(item=>item.key))],
        desktop:expected[desktop].key,mobile:expected[mobile].key,unknown:expected[unknown].key,
        samePhone:expected[desktop].svg===expected[mobile].svg};
    }finally{appState.devices.length=length;}
  });
  assert.deepEqual(art.mismatch,[]);
  assert.equal(art.desktop,'ip-phone');
  assert.equal(art.mobile,'ip-phone');
  assert.ok(art.samePhone);
  assert.equal(art.unknown,'generic-unknown');
  for(const key of ['camera-dome','camera-turret','camera-ptz','ip-phone','generic-unknown'])
    assert.ok(art.keys.includes(key),key);
  // Measure the image actually loaded by Overall against the approved Review 04 switch faces (#608).
  // The projection check above would also pass if both consumers received the unfinished drawing.
  const faces=await page.evaluate(async()=>{
    const examples=[
      ['USW-16-POE',18],['USW-24-POE',26],['USW-48-POE',52],['USW-Flex-Mini',5],
      ['USW-24-POE',18],['USW-24-POE',26,2],['USW-Flex-Mini',5,1,'Unknown']
    ];
    const length=appState.devices.length;
    const overall=document.querySelector('.topology [data-view="Overall"]');
    try{
      examples.forEach(([model,portCount,rackUHeight=1,mountType=portCount===5?'On A Desk':'Rack Mounted'],index)=>{
        const id='face-'+index;
        appState.devices.push({id,name:id,type:'Switch',manufacturer:'Ubiquiti',model,rackUHeight,mountType,
          typeDetails:{portCount}});
      });
      overall.click();
      return await Promise.all(examples.map(async(_,index)=>{
        const image=document.querySelector('.topology-node[data-id="face-'+index+'"] img');
        await image.decode();
        const svg=new DOMParser().parseFromString(decodeURIComponent(image.src.split(',')[1]),'image/svg+xml');
        return {
          layout:svg.documentElement.getAttribute('data-layout'),
          banks:[...svg.querySelectorAll('.recesses rect')].map(rect=>[+rect.getAttribute('x'),+rect.getAttribute('width')]),
          ports:[...svg.querySelectorAll('[data-art-port]')].map(port=>[
            +port.querySelector('text').textContent,port.dataset.artConnector,port.getAttribute('transform')
          ])
        };
      }));
    }finally{
      appState.devices.length=length;
      document.querySelector('.topology [data-view="Overall"]').click();
    }
  });
  assert.deepEqual(faces.map(face=>face.layout),['Documented','Documented','Documented','Documented','Schematic','Schematic',null]);
  assert.deepEqual(faces[0].banks,[[588,136],[726,136],[875,37]]);
  assert.deepEqual(faces[1].banks,[[456,202],[660,202],[875,37]]);
  assert.deepEqual(faces[2].banks,[[23,200],[225,200],[427,200],[629,200],[842,70]]);
  for(const [index,copper,fibre] of [[0,16,2],[1,24,2],[2,48,4],[3,5,0]]){
    const {ports}=faces[index];
    assert.equal(ports.length,copper+fibre);
    ports.forEach(([number,type,position],i)=>{
      assert.equal(number,i+1);
      assert.equal(type,i<copper?'rj45':'sfp');
      if(fibre)assert.ok(position.endsWith(i%2?',74)':',43)'));
      else assert.equal(position,'translate('+[278,334,390,446,502][i]+',49)');
    });
  }
  assert.deepEqual(faces[1].ports.slice(-2),[[25,'sfp','translate(878.5,43)'],[26,'sfp','translate(878.5,74)']]);
  assert.equal(faces[6].ports.length,0);
  let downloadCount=0,firstDownload;
  async function download(format){
    // Chromium drops requests after ten downloads in one second. Start the next group
    // once that second has passed, even on a fast computer.
    if(downloadCount===10){
      await page.waitForFunction(start=>performance.now()-start>1000,firstDownload);
      downloadCount=0;
    }
    const pending=page.waitForEvent('download');
    await root.locator('[data-export="'+format+'"]').click();
    const file=await pending;
    if(downloadCount===0)firstDownload=await page.evaluate(()=>performance.now());
    downloadCount++;
    assert.ok(file.suggestedFilename().endsWith('.'+format));
    return fs.readFileSync(await file.path());
  }
  await root.locator('[data-zoom="0.1"]').click();
  const xml=(await download('drawio')).toString();
  assert.match(xml,/Legacy-Test-01/);
  assert.ok(await page.evaluate(text=>{
    const doc=new DOMParser().parseFromString(text,'application/xml');
    const edges=[...doc.querySelectorAll('mxCell[edge]')];
    return !doc.querySelector('parsererror')&&edges.length>6&&edges.every(edge=>
      ['source','target'].every(key=>doc.getElementById(edge.getAttribute(key))));
  },xml));
  assert.ok((await download('pdf')).toString('latin1').startsWith('%PDF-'));
  const scene=JSON.parse((await download('excalidraw')).toString());
  assert.equal(scene.type,'excalidraw');
  const byId=new Map(scene.elements.map(item=>[item.id,item]));
  const arrows=scene.elements.filter(item=>item.type==='arrow');
  assert.equal(arrows.length,await canvas.locator(':scope > svg > polyline').count());
  for(const arrow of arrows){
    for(const end of [arrow.startBinding,arrow.endBinding]){
      const shape=byId.get(end.elementId);
      assert.equal(shape.type,'rectangle');
      assert.ok(shape.boundElements.some(bound=>bound.id===arrow.id));
    }
    assert.ok(arrow.boundElements.some(bound=>byId.get(bound.id).containerId===arrow.id));
  }
  const labels=scene.elements.filter(item=>item.type==='text');
  assert.equal(labels.filter(item=>item.text==='Hosts VM').length,3);
  assert.equal(labels.filter(item=>item.text.startsWith('Wall Socket')&&item.text.includes('Socket Not Recorded')).length,2);
  const images=scene.elements.filter(item=>item.type==='image');
  assert.equal(images.length,await canvas.locator('img').count());
  for(const image of images)assert.match(scene.files[image.fileId].dataURL,/^data:image\/svg\+xml;base64,/);
  for(const feed of before.connections.links.filter(row=>row.source.feed))
    assert.ok(!JSON.stringify(scene).includes(feed.id)&&!xml.includes(feed.id));
  for(const view of ['Overall','Power']){
    await root.locator('[data-view="'+view+'"]').click();
    const location=root.locator('[data-filter="location"]');
    assert.equal(await location.locator('option[value="Plant Room"]').count(),1);
    await location.selectOption('Plant Room');
    assert.equal(await canvas.locator('.topology-node').filter({hasText:'Socket Not Recorded'}).count(),2);
    const diagram=(await download('excalidraw')).toString();
    assert.match(diagram,/Plant Room/);
    assert.doesNotMatch(diagram,/Office UPS/);
    await root.locator('[data-list]').click();
    const list=(await download('csv')).toString();
    assert.equal(list.match(/Socket Not Recorded/g)?.length,2);
    assert.doesNotMatch(list,/Office UPS/);
    await root.locator('[data-list]').click();
    await location.selectOption('');
  }
  assert.match(await canvas.innerText(),/PoE/);
  await root.locator('[data-view="Dependencies"]').click();
  assert.equal(await canvas.getByText(/Depends On/).count(),2);
  await root.locator('[data-view="Network"]').click();
  await root.locator('[data-filter="vlan"]').selectOption('uplink');
  assert.match(await canvas.innerText(),/Studio AP/);
  assert.doesNotMatch(await canvas.innerText(),/Archive NAS/);
  const filtered=(await download('excalidraw')).toString();
  assert.match(filtered,/Studio AP/);
  assert.doesNotMatch(filtered,/Archive NAS|Socket Not Recorded/);
  await root.locator('[data-filter="vlan"]').selectOption('');
  await root.locator('[data-view="Overall"]').click();
  await root.locator('[data-list]').click();
  for(const format of ['csv','txt']){
    const contents=(await download(format)).toString();
    for(const text of ['Rack A','Installation','Power','Office UPS','Engineering','VM Hosting','Network Infrastructure','Socket Not Recorded'])
      assert.ok(contents.includes(text),text);
  }
  const listPdf=(await download('pdf')).toString('latin1');
  assert.ok(listPdf.startsWith('%PDF-'));
  assert.ok(listPdf.includes(Buffer.from('Overall Topology · Connection List','utf16le').swap16().toString('hex')));
  await root.locator('[data-filter="location"]').selectOption('Server Room');
  const crossLocation=(await download('txt')).toString();
  assert.match(crossLocation,/Office Switch · Port 3/);
  assert.doesNotMatch(crossLocation,/Office Switch · Port 6/);
  await page.evaluate(()=>{switchTab('devices');openDeviceModal('battery');});
  await page.locator('#device-form-tab-hardware').click();
  const preview=page.locator('.equipment-preview');
  await preview.locator('[data-endpoint="2"]').press('Space');
  assert.match(await preview.innerText(),/Outlet 2 · Office Switch · Power Input 1/);
  await preview.locator('[data-endpoint="1"]').press('Space');
  assert.match(await preview.innerText(),/Outlet 1 · No connection recorded/);
  await page.keyboard.press('Escape');
  await page.locator('#modal-container').waitFor({state:'hidden'});

  // Save resolves the socket. Keep feedback below the field even when its label wraps.
  await page.evaluate(()=>openDeviceModal('visual-device-3'));
  await page.locator('#device-form-tab-networking').click();
  const dialog=page.locator('.device-port-prompt[open]');
  const field=dialog.locator('[data-input="socket"]'),add=dialog.locator('[data-connect="inline"]');
  const viewport=page.viewportSize();
  for(const action of ['network','power:0']){
    if(action==='power:0')await page.locator('#device-form-tab-hardware').click();
    const trigger=page.locator('[data-connect="'+action+'"]');
    await trigger.click();
    if(action==='network'){
      await dialog.locator('[data-local] [data-input="interface"]').selectOption('custom');
      await dialog.locator('[data-local] [data-input="label"]').fill('LAN');
    }
    await dialog.locator('[data-input="mode"]').selectOption('wall');
    await dialog.locator('[data-input="location"]').selectOption('Office');
    await field.focus();
    assert.equal(await add.count(),0);
    assert.ok(await field.evaluate(el=>el===document.activeElement));
    const guidance=dialog.locator('[data-socket-state]');
    assert.ok(await guidance.isVisible());
    assert.equal(await guidance.innerText(),'Choose an existing reference or type a new one.',action);
    for(const width of [viewport.width,320]){
      await page.setViewportSize({width,height:viewport.height});
      const input=await field.boundingBox();
      assert.ok((await guidance.boundingBox()).y>=input.y+input.height);
      assert.ok(await dialog.locator('.device-port-body').evaluate(el=>el.scrollWidth<=el.clientWidth));
      if(width===320&&action==='network'){
        await dialog.locator('[data-prompt-edit="apply"]').click();
        const message=dialog.locator('[role="alert"]');
        assert.match(await message.innerText(),/Choose or enter a socket reference/);
        const current=await field.boundingBox();
        assert.ok((await message.boundingBox()).y>=current.y+current.height);
      }
    }
    await field.fill('Cancelled reference');
    assert.equal(await guidance.innerText(),'Save adds this socket to the selected Location.');
    await field.press('Tab');
    assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement)));
    await page.setViewportSize(viewport);
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    await page.waitForFunction(task=>document.activeElement?.dataset.connect===task,action);
  }
  await page.keyboard.press('Escape');
  await page.locator('#modal-container').waitFor({state:'hidden'});
  assert.deepEqual((await state(page)).connections,before.connections);
}

async function checkPrinting(page, context, rackId) {
  const before = savedRecords(await state(page));
  const pages = context.pages().length;
  await page.evaluate(() => { window.print = () => { throw Error('Unexpected print dialogue'); }; });
  const download = page.waitForEvent('download');
  await page.evaluate(id => printRackElevation(id), rackId);
  const file = await download;
  assert.match(file.suggestedFilename(), /Elevations.pdf$/);
  const pdf = require('node:fs').readFileSync(await file.path()).toString('latin1');
  assert.ok(pdf.startsWith('%PDF-'));
  for (const text of ['Test Rack <&>', 'Front Elevation', 'Rear Elevation', 'rack-test-fixed',
                      'rack-test-moving','Test Patch Panel','Test Vertical PDU','Vertical Accessories'])
    assert.ok(pdf.includes(text)||pdf.includes(Buffer.from(text,'utf16le').swap16().toString('hex')), text);
  assert.equal((pdf.match(/\(U\d+\)/g) || []).length, 28);
  assert.equal(context.pages().length, pages);
  assert.equal(await page.locator('#rack-print-frame').count(), 0);
  await page.evaluate(() => switchTab('devices'));
  assert.deepEqual(savedRecords(await state(page)), before);
}

// Edit actual connectors. Group labels, VLAN membership and cables have different save contracts.
async function checkPortDrafts({page,context,address},capture=async()=>{}){
  const device='edge-switch';
  const record={id:device,type:'Switch',name:'Office Switch',location:'Office',mountType:'Unknown',
    status:'Active',primaryIp:'',typeDetails:{portCount:48,powerInputCount:1}};
  await post(context,address,'/api/devices/create',{record});
  await post(context,address,'/api/ipam/subnets/save',{changes:[183,192,205].map((vlanId,i)=>({
    collection:'vlans',id:'zone'+i,expected:null,record:{id:'zone'+i,name:['Engineering','Phones','Lab'][i],vlanId}
  })),expectedVlans:[]});
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(id=>{switchTab('devices');openDeviceDetailView(id);},device);
  await page.locator('.equipment-face[data-key="generic-unknown"] svg').waitFor();
  assert.equal(await page.locator('.equipment-face [data-art-port]').count(),0);
  await page.evaluate(()=>closeModal(true));
  const open=async()=>{
    await page.evaluate(id=>openDeviceModal(id),device);
    await page.locator('#device-form-tab-hardware').click();
    await page.locator('.equipment-face[data-key="unassigned-connectors"] [data-endpoint="48"]').waitFor();
  };
  const form=page.locator('#device-editor-form'),dialog=page.locator('dialog[open]');
  const action=task=>form.locator('[data-port-edit="'+task+'"]');
  const socket=n=>page.locator('[data-endpoint="'+n+'"]');
  const field=name=>dialog.locator('[data-input="'+name+'"]');
  const tagged=dialog.getByRole('button',{name:/^Tagged VLANs /});
  const choices=dialog.locator('#tagged-choices');
  const openTags=async()=>{
    assert.equal(await tagged.getAttribute('aria-expanded'),'false');
    assert.ok(await choices.isHidden());
    await tagged.click();
    assert.equal(await tagged.getAttribute('aria-expanded'),'true');
    assert.ok(await choices.isVisible());
  };
  const apply=async()=>{
    await dialog.getByRole('button',{name:'Save',exact:true}).click();
    await dialog.waitFor({state:'hidden'});
  };
  const save=async()=>{
    await page.locator('button[form="device-editor-form"][type="submit"]').click();
    await page.locator('#modal-container').waitFor({state:'hidden'});
    return state(page);
  };
  await open();
  await action('multiple').click();
  for(const n of [1,2,3,4])await socket(n).click();
  await action('multiple').click();
  await action('assign').click();
  assert.equal(await field('mode').count(),0);
  await field('native').selectOption({index:2});
  assert.equal(await field('tags').count(),0);
  assert.equal(await dialog.locator('[data-tag-state]').count(),0);
  assert.equal(await tagged.innerText(),'Not Recorded');
  assert.equal(await dialog.locator('[data-vlan]:visible').count(),0);
  await tagged.press('ArrowDown');
  assert.ok(await dialog.locator('[data-vlan="zone1"]').evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  await page.keyboard.press('Escape');
  assert.ok(await tagged.evaluate(el=>el===document.activeElement));
  assert.equal(await tagged.innerText(),'VLAN 192 — Phones, VLAN 205 — Lab');
  await openTags();
  assert.equal(await dialog.locator('[data-vlan]:visible').count(),2);
  assert.ok(await dialog.locator('[data-vlan="zone0"]').isHidden());
  assert.ok(await dialog.locator('[data-vlan="zone0"]').isDisabled());
  await page.keyboard.press('Escape');
  assert.ok(await choices.isHidden());
  assert.ok(await dialog.isVisible());
  await openTags();
  for(const box of await dialog.locator('[data-vlan]:enabled').all())await box.check();
  await tagged.click();
  assert.ok(await choices.isHidden());
  assert.equal((await state(page)).connections.memberships.length,0);
  await dialog.locator('[data-choice="maxSpeed"]').filter({hasText:'100 Mb/s'}).click();
  await capture(page,'selected-ports');
  await apply();
  const group=await state(page);
  assert.equal(group.connections.memberships.length,4);
  const specs=group.batch1.devices[device].portInventory.network.overrides;
  for(const n of [1,2,3,4])assert.equal(specs[n].maxSpeed,'100 Mb/s');
  assert.ok(!await form.evaluate(f=>formHasChanges(f)));
  assert.equal(await form.locator('[data-network-port-group]').count(),0);
  const first=await save();
  assert.equal(first.connections.memberships.length,4);
  for(const item of first.connections.memberships){
    assert.equal(item.native,first.vlans[0].id);
    assert.deepEqual(item.tags.slice().sort(),first.vlans.slice(1).map(v=>v.id).sort());
  }
  await open();
  await socket(3).click();
  assert.equal(await dialog.locator('[data-vlan]:checked').count(),2);
  assert.equal(await tagged.innerText(),'VLAN 192 — Phones, VLAN 205 — Lab');
  await apply();
  assert.ok(!await form.evaluate(f=>formHasChanges(f)));
  await socket(3).click();
  await field('mode').selectOption('wall');
  await field('location').selectOption('Office');
  assert.equal(await dialog.locator('[data-connect="inline"]').count(),0);
  await field('socket').fill('Office-03');
  await dialog.locator('[data-choice="portType"]').filter({hasText:'RJ45'}).click();
  await dialog.locator('[data-choice="maxSpeed"]').filter({hasText:'1 Gb/s'}).click();
  await capture(page,'port-with-cable');
  await apply();
  const portSave=await state(page);
  assert.equal(portSave.connections.links[0].target.label,'Office-03');
  assert.deepEqual(portSave.batch1.devices[device].portInventory.network.overrides['3'],{portType:'RJ45',maxSpeed:'1 Gb/s'});
  assert.ok(!await form.evaluate(f=>formHasChanges(f)));
  await socket(4).click();
  await apply();
  assert.ok(!await form.evaluate(f=>formHasChanges(f)));
  await form.locator('[data-connect="power:1"]').click();
  await field('mode').selectOption('wall');
  await field('location').selectOption('Office');
  await apply();
  const second=await save();
  assert.deepEqual(second.connections.memberships,first.connections.memberships);
  assert.equal(second.connections.links.filter(link=>link.kind==='network').length,1);
  assert.equal(second.connections.links.filter(link=>link.kind==='power').length,1);
  await open();
  await socket(3).click();
  assert.match(await dialog.innerText(),/Office-03/);
  await field('native').selectOption('none');
  await apply();
  const final=await save();
  const changed=final.connections.memberships.find(item=>item.port.number===3);
  assert.equal(changed.native,false);
  assert.deepEqual(changed.tags,second.connections.memberships.find(item=>item.port.number===3).tags);
  const others=value=>value.connections.memberships.filter(item=>item.port.number!==3);
  assert.deepEqual(others(final),others(first));
  assert.deepEqual(final.connections.links,second.connections.links);
  await open();
  await socket(1).click();
  const tags=dialog.locator('[data-vlan]:visible');
  await field('native').selectOption('id:zone1');
  assert.equal(await tagged.innerText(),'VLAN 205 — Lab');
  await openTags();
  assert.equal(await tags.evaluateAll(items=>items.filter(box=>box.checked).map(box=>box.dataset.vlan)).then(ids=>ids.join()),'zone2');
  await dialog.locator('[data-vlan="zone2"]').uncheck();
  assert.equal(await tagged.innerText(),'No Tagged VLANs');
  await apply();
  await socket(5).click();
  await field('native').selectOption('none');
  await apply();
  await socket(6).click();
  await openTags();
  await dialog.locator('[data-vlan="zone2"]').check();
  assert.ok(await choices.isVisible());
  await dialog.locator('[data-vlan="zone2"]').uncheck();
  await apply();
  const stored=await state(page);
  await closeEditor(page);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  const saved=await state(page);
  assert.deepEqual(saved.connections,stored.connections);
  assert.deepEqual(saved.batch1.devices[device],stored.batch1.devices[device]);
  const member=n=>saved.connections.memberships.find(item=>item.port.number===n);
  assert.equal(member(1).native,'zone1');
  assert.deepEqual(member(1).tags,[]);
  assert.equal(member(5).tags,null);
  assert.deepEqual(member(6).tags,[]);
  await open();
  for(const [number,label] of [[5,'Not Recorded'],[6,'No Tagged VLANs']]){
    await socket(number).click();
    assert.equal(await tagged.innerText(),label);
    await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  }
  await action('multiple').click();
  for(const n of [1,2,5,6])await socket(n).click();
  await action('multiple').click();
  await action('assign').click();
  const keep=dialog.locator('[data-tag-state="keep"]');
  assert.equal(await tagged.innerText(),'Keep Existing VLANs');
  await openTags();
  assert.ok(await dialog.getByRole('checkbox',{name:'Keep Existing VLANs'}).isVisible());
  assert.ok(await keep.isChecked());
  assert.ok(await dialog.locator('[data-vlan="zone2"]').evaluate(box=>box.indeterminate));
  await dialog.locator('[data-vlan="zone2"]').click();
  assert.ok(!await keep.isChecked());
  await keep.check();
  assert.equal(await tagged.innerText(),'Keep Existing VLANs');
  await apply();
  assert.ok(!await form.evaluate(f=>formHasChanges(f)));
  await page.evaluate(()=>closeModal());
  assert.deepEqual((await state(page)).connections.memberships,saved.connections.memberships);

  // Save settings, VLANs, a new socket and a cable together. Discard only the unrelated name.
  await open();
  await page.locator('#device-form-tab-general').click();
  await page.locator('#dev-name').fill('Unrelated name');
  await page.locator('#device-form-tab-hardware').click();
  await socket(7).click();
  await dialog.getByRole('button',{name:'SFP',exact:true}).click();
  await dialog.getByRole('button',{name:'10 Gb/s',exact:true}).click();
  await field('native').selectOption('id:zone0');
  await openTags();
  await dialog.locator('[data-vlan="zone2"]').check();
  await field('mode').selectOption('wall');
  await field('location').selectOption('Office');
  assert.equal(await dialog.locator('[data-connect="inline"]').count(),0);
  await field('socket').fill('Office-07');
  await capture(page,'combined-settings');
  await dialog.getByRole('button',{name:'Save',exact:true}).press('Enter');
  await dialog.waitFor({state:'hidden'});
  const combined=await state(page);
  assert.equal(deviceById(combined,device).name,record.name);
  assert.equal(await page.locator('#dev-name').inputValue(),'Unrelated name');
  assert.ok(await form.evaluate(f=>formHasChanges(f)));
  assert.deepEqual(combined.batch1.devices[device].portInventory.network.overrides['7'],{portType:'SFP',maxSpeed:'10 Gb/s'});
  assert.deepEqual(combined.connections.memberships.find(m=>m.port.number===7),
    {port:{device,number:7,kind:'network'},native:'zone0',tags:['zone2']});
  assert.ok(combined.connections.links.some(l=>l.source.number===7&&l.target.label==='Office-07'));
  assert.ok(combined.connections.sockets.some(s=>s.label==='Office-07'));
  await page.evaluate(()=>closeModal(true,null,true));
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  const reopened=await state(page);
  assert.deepEqual(deviceById(reopened,device),deviceById(combined,device));
  assert.deepEqual(reopened.connections,combined.connections);
  assert.deepEqual(reopened.batch1.devices[device],combined.batch1.devices[device]);
  await open();
  await socket(7).click();
  assert.match(await dialog.innerText(),/Office-07/);
  assert.equal(await field('native').inputValue(),'id:zone0');
  assert.equal(await tagged.innerText(),'VLAN 205 — Lab');
  assert.ok(await dialog.locator('[data-vlan="zone2"]').isChecked());
  await capture(page,'combined-reopened');
  await dialog.getByRole('button',{name:'Reset Selected Ports'}).click();
  await dialog.getByRole('button',{name:'Cancel'}).click();
  assert.deepEqual((await state(page)).batch1.devices[device],combined.batch1.devices[device]);
}

async function checkConnectionPrompts({page,context,address}) {
  const dialog=page.locator('.device-port-prompt[open]');
  const field=key=>dialog.locator('[data-input="'+key+'"]');
  const action=key=>page.locator('[data-connect="'+key+'"]');
  const apply=dialog.locator('[data-prompt-edit="apply"]');
  const focus=async key=>{
    await page.waitForFunction(key=>document.activeElement.dataset.connect===key,key);
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(()=>document.activeElement!==document.body&&
      !document.activeElement.matches('.device-review-close')));
  };
  const wall=async reference=>{
    await field('mode').selectOption('wall');
    await field('location').selectOption('Office');
    if(reference){
      assert.equal(await action('inline').count(),0);
      await field('socket').fill(reference);
    }
  };
  const edit=async id=>{
    await page.evaluate(id=>{switchTab('devices');openDeviceModal(id);},id);
    await page.locator('#device-form-tab-networking').click();
  };
  const peer=async name=>{
    const option=field('peer').locator('option').filter({hasText:name});
    await field('peer').selectOption(await option.getAttribute('value'));
  };
  const save=async()=> {
    await page.locator('button[form="device-editor-form"][type="submit"]').click();
    await page.locator('#modal-container').waitFor({state:'hidden'});
  };
  const record={name:'Office Switch',id:'office',location:'Office',type:'Switch',status:'Active',
    primaryIp:'',mountType:'On A Desk',typeDetails:{portCount:8,powerInputCount:32}};
  await post(context,address,'/api/devices/create',{record});
  await post(context,address,'/api/devices/create',{record:{...record,name:'Injector',id:'injector',
    type:'__caffoot_builtin_poe_injector__',typeDetails:{poeChannelCount:2,powerInputCount:1}}});
  await post(context,address,'/api/devices/create',{record:{...record,name:'Studio NAS',id:'studio',type:'NAS',
    typeDetails:{powerInputCount:2}}});
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await edit('office');
  const number=page.locator('.connection-actions [data-input="input"]');
  assert.equal(await number.count(),0);
  assert.equal(await page.locator('[data-connect^="power:"]').count(),32);
  await page.locator('#device-form-tab-hardware').click();
  await page.locator('[data-device-detail-field="powerInputCount"]').fill('33');
  await page.locator('#device-detail-power-input-count').blur();
  assert.equal(await page.locator('[data-connect^="power"]').count(),0);
  assert.match(await page.locator('.device-input-feeds').innerText(),/Save the Device/);
  await save();
  await edit('office');
  await page.locator('#device-form-tab-hardware').click();
  assert.equal(await page.locator('#device-form-panel-networking [data-connect^="power"]').count(),0);
  assert.ok(await number.isVisible());
  const validate=async(value,pattern)=>{
    await number.fill(value);
    await action('power').click();
    assert.ok(await number.evaluate(el=>el===document.activeElement&&el.getAttribute('aria-invalid')==='true'&&
      document.getElementById(el.getAttribute('aria-describedby'))?.matches('[role="alert"]')));
    const error=page.locator('#power-input-error');
    assert.match(await error.innerText(),pattern);
    assert.ok(await error.evaluate(el=>{
      const box=el.getBoundingClientRect();
      return document.elementFromPoint(box.left+box.width/2,box.top+box.height/2)===el;
    }));
    assert.equal(await dialog.count(),0);
  };
  for(const value of ['','0','34','1.5'])await validate(value,/1 to 33/);
  await number.fill('33');
  assert.equal(await page.locator('#power-input-error').count(),0);
  await action('power').press('Enter');
  await wall();
  await apply.press('Enter');
  await focus('power');
  await validate('33',/already connected/);
  await number.fill('1');
  assert.equal(await number.getAttribute('aria-invalid'),null);
  await page.locator('#device-form-tab-networking').click();
  await action('network').click();
  const local=dialog.locator('[data-local] [data-input="number"]');
  await local.selectOption('5');
  await wall('Exhibit-03');
  await local.selectOption('6');
  assert.equal(await field('mode').inputValue(),'wall');
  assert.equal(await field('location').inputValue(),'Office');
  assert.equal(await field('socket').inputValue(),'Exhibit-03');
  await apply.press('Enter');
  await focus('network');
  await action('depend').press('Enter');
  await apply.press('Enter');
  assert.ok(await field('provider').evaluate(el=>el===document.activeElement&&el.getAttribute('aria-invalid')==='true'));
  await field('provider').selectOption('studio');
  await apply.press('Enter');
  await focus('depend');
  await save();
  const saved=await state(page);
  assert.equal(saved.connections.links.length,2);
  assert.ok(saved.connections.links.some(link=>link.source.number===6&&link.target.label==='Exhibit-03'));
  assert.ok(saved.connections.links.some(link=>link.target.number===33));
  assert.equal(saved.connections.dependencies.length,1);
  await edit('studio');
  await action('network').press('Enter');
  const label=dialog.locator('[data-local] [data-input="label"]');
  await dialog.locator('[data-local] [data-input="interface"]').selectOption('custom');
  await label.fill('LAN A');
  await peer('Office Switch');
  await field('number').selectOption('7');
  await field('poe').check();
  await label.fill('LAN B');
  assert.equal(await field('number').inputValue(),'7');
  assert.ok(await field('poe').isChecked());
  await peer('Reception-PC');
  assert.equal(await field('number').count(),0);
  await dialog.locator('[data-prompt-edit="cancel"]').press('Enter');
  await focus('network');
  await page.locator('#device-form-tab-hardware').click();
  await action('power:1').click();
  await wall('Unconfirmed');
  await dialog.locator('[data-prompt-edit="cancel"]').click();
  assert.deepEqual((await state(page)).connections,saved.connections);
  for(const input of [1,2]){
    await action('power:'+input).press('Enter');
    await wall();
    await apply.press('Enter');
    if(input===1)await focus('power:2');
    else await page.waitForFunction(()=>document.activeElement?.dataset.deviceDetailField==='powerInputCount');
  }
  const committed=(await state(page)).connections;
  assert.equal(committed.links.filter(l=>l.target.device==='studio'&&l.source.kind==='wallPower').length,2);
  await closeEditor(page);
  assert.deepEqual((await state(page)).connections,committed);
  await edit('injector');
  await action('network').click();
  const channel=dialog.locator('[data-local] [data-input="channel"]');
  await local.selectOption('1');
  await peer('Office Switch');
  const remote=dialog.locator('[data-remote] [data-input="number"]');
  await remote.selectOption('7');
  await field('poe').check();
  await channel.selectOption('poeOut');
  assert.equal(await field('supplier').inputValue(),'there');
  assert.ok(await field('poe').isChecked());
  await field('supplier').selectOption('here');
  await channel.selectOption('network');
  assert.equal(await local.inputValue(),'1');
  assert.equal(await remote.inputValue(),'7');
  assert.ok(!await field('poe').isChecked());
  assert.match(await dialog.innerText(),/cannot supply PoE/);
  await field('poe').check();
  assert.doesNotMatch(await dialog.innerText(),/cannot supply PoE/);
  await channel.selectOption('poeOut');
  await field('supplier').selectOption('here');
  await field('supplier').focus();
  await channel.selectOption('network');
  assert.match(await dialog.innerText(),/cannot supply PoE/);
  await page.keyboard.press('Escape');
  await focus('network');
  await closeEditor(page);
  assert.deepEqual((await state(page)).connections,committed);
  await page.evaluate(()=>switchTab('ipam'));
  await page.locator('[data-action="select-ipam-section"][data-view="manage"]:visible').first().click();
  await action('vlan:').press('Enter');
  await field('number').fill('47');
  await field('name').fill('Workshop');
  await apply.press('Enter');
  await focus('vlan:');
  const vlan=(await state(page)).vlans.find(item=>item.name==='Workshop');
  await action('vlan:'+vlan.id).press('Enter');
  await field('name').fill('Workshop Network');
  await apply.press('Enter');
  await focus('vlan:'+vlan.id);
  await page.evaluate(()=>{switchTab('devices');openManageLocationsModal();});
  await action('sockets').press('Enter');
  await field('location').selectOption('Office');
  await field('reference').fill('Office-03');
  await apply.press('Enter');
  await focus('sockets');
}

async function checkShelfConnections(session) {
  const {page,context,address}=session;
  const shelfPrinter=deviceById(await state(page),'shelf');
  const {revision,reservationId}=await post(context,address,'/api/devices/edit/start',{deviceId:'shelf',reservationVersion:1});
  await post(context,address,'/api/devices/edit/save',{deviceId:'shelf',revision,reservationId,
    record:{...shelfPrinter,typeDetails:{...shelfPrinter.typeDetails,networkConnection:'Ethernet'}}});
  const revisions=(await state(page)).deviceRevisions;
  await post(context,address,'/api/devices/create',{record:{id:'backup',name:'Backup NAS',type:'NAS',
    status:'Active',location:'Office',primaryIp:'',mountType:'Tabletop / Shelf Mounted',rackId:'rack',
    rackShelfAccessoryId:'shelf-a',typeDetails:{powerInputCount:1}},
    connections:{revisions,links:[
      {kind:'network',source:{device:'backup',kind:'network',label:'LAN 1'},target:{device:'shelf',kind:'network',label:'LAN'}},
      {kind:'power',source:{kind:'wallPower',location:'Office'},target:{device:'backup',kind:'powerInput',number:1}}
    ]}});
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>{switchTab('racks');requestRackAccessoryDeletion('shelf-a');});
  const form=page.locator('#rack-shelf-removal-form');
  const printer=form.locator('[data-shelf-device-choice="shelf"]');
  const nas=form.locator('[data-shelf-device-choice="backup"]');
  await printer.selectOption('shelf:shelf-b');
  const row=form.locator('.rack-form-grid:has([data-shelf-device-choice="backup"])');
  await row.locator('[data-shelf-target-rack]').selectOption('rack-b');
  await row.locator('[data-add-replacement-shelf]').click();
  await page.locator('#rack-accessory-form [name="name"]').fill('Backup Shelf');
  await page.locator('#rack-accessory-form [name="startU"]').selectOption('8');
  await submit(page,'#rack-accessory-form');
  await form.waitFor();
  const selected=await nas.inputValue();
  const before=await state(page);
  assert.equal(accessoryById(before,selected.slice(6)).name,'Backup Shelf');
  const prompt=page.locator('.device-port-prompt[open]');
  const accept=prompt.locator('[data-prompt-edit="apply"]');
  const route='/api/inventory/rack-shelves/remove';
  let writes=0;
  page.on('request',request=>{if(request.url()===address+route)writes++;});
  for(const cancel of [true,false]){
    await submit(page,'#rack-shelf-removal-form');
    const reviewed=[];
    for(let index=0;index<2;index++){
      const name=await prompt.locator('strong').first().innerText();
      reviewed.push(name);
      const text=await prompt.innerText();
      for(const expected of ['Network Rack','Second Rack','Network Connections'])assert.ok(text.includes(expected));
      if(name==='Backup NAS')assert.match(text,/Power Connections/);
      if(cancel&&index===1)await prompt.getByRole('button',{name:'Cancel'}).click();
      else await accept.click();
    }
    assert.deepEqual(reviewed.sort(),['Backup NAS','Shelf Printer']);
    if(cancel){
      await prompt.waitFor({state:'hidden'});
      assert.equal(writes,0);
      assert.equal(await printer.inputValue(),'shelf:shelf-b');
      assert.equal(await nas.inputValue(),selected);
      assert.deepEqual(savedRecords(await state(page)),savedRecords(before));
    }
  }
  const after=await persisted(page,data=>!accessoryById(data,'shelf-a'),'Reviewed shelf moves');
  assert.equal(writes,1);
  assert.equal(deviceById(after,'shelf').rackShelfAccessoryId,'shelf-b');
  assert.equal(deviceById(after,'backup').rackShelfAccessoryId,selected.slice(6));
  assert.deepEqual(after.connections,before.connections);
}

// The linked shelf removal is a distinct write from the earlier review read.
// Its result must not close or focus a newer Rack form.
async function checkShelfRemovalCompletion({page,context,address},mode){
  const endpoint='/api/inventory/rack-shelves/remove';
  const session=await (await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const before=await state(page);
  await page.evaluate(()=>{switchTab('racks');requestRackAccessoryDeletion('shelf-a');});
  const form=page.locator('#rack-shelf-removal-form');
  await form.waitFor();await form.locator('[data-shelf-device-choice="shelf"]').selectOption('retire');
  let release,seen,requests=0,grant;
  const gate=new Promise(r=>release=r),started=new Promise(r=>seen=r);
  const handler=async route=>{
    requests++;
    if(mode==='failure'){
      const response=await context.request.post(address+'/api/devices/edit/start',{headers,data:{deviceId:'shelf',reservationVersion:1}});
      assert.equal(response.status(),200,await response.text());grant=await response.json();
    }
    if(mode==='precommit'){seen();await gate;}
    const response=await route.fetch();assert.equal(response.status(),mode==='failure'?400:200,await response.text());
    if(mode!=='precommit'){seen();await gate;}
    if(mode==='unknown')await route.abort('failed');else await route.fulfill({response});
  };
  await page.route('**'+endpoint,handler);
  await submit(page,'#rack-shelf-removal-form');await started;
  await page.evaluate(()=>{closeModal(true);openRackModal();});
  const name=page.locator('#rack-name');await name.fill('Newer Rack draft');await name.focus();
  await name.evaluate(field=>window.shelfCompletionField=field);
  release();
  const expected=mode==='failure'?'being edited':mode==='unknown'?'The result could not be confirmed':'Shelf removal saved.';
  await page.waitForFunction(expected=>document.querySelector('#toast-message').textContent.includes(expected),expected);
  assert.equal(await name.inputValue(),'Newer Rack draft');
  assert.ok(await name.evaluate(field=>field===document.activeElement&&field===window.shelfCompletionField));
  assert.equal(await name.getAttribute('aria-invalid'),null);
  assert.equal(requests,1);
  const saved=await state(page);
  assert.equal(!!accessoryById(saved,'shelf-a'),mode==='failure');
  assert.equal(await page.evaluate(()=>appState.rackAccessories.some(a=>a.id==='shelf-a')),mode==='failure');
  if(mode==='failure'){
    assert.deepEqual(savedRecords(saved),savedRecords(before));
    const response=await context.request.post(address+'/api/devices/edit/cancel',{headers,data:{deviceId:'shelf',reservationId:grant.reservationId}});
    assert.deepEqual(await response.json(),{status:'released'});
  }else assert.equal(deviceById(saved,'shelf').status,'Retired');
  await page.unroute('**'+endpoint,handler);
  await page.evaluate(()=>closeModal(true));
  console.log('Held shelf removal '+mode+': later Rack draft, focus and independent saved records passed.');
}

async function checkShelfEditor(page) {
  const layout=layoutSuite({
    shelf:rackDialog('#rack-accessory-form',{'[name="type"]:disabled':{count:1},[rackSelect('[name="startU"]')]:{count:1}}),
    removal:rackDialog('#rack-shelf-removal-form',{'[data-shelf-device-choice="shelf"]':{count:1}})
  });
  const savedBefore=savedRecords(await state(page));
  for(const fail of [false,true]){
    await page.evaluate(()=>{switchTab('racks');openRackAccessoryEditor('rack',4,'shelf-a');});
    let release,started,finished;const hold=new Promise(r=>release=r),seen=new Promise(r=>started=r),done=new Promise(r=>finished=r);
    let reads=0;
    await page.route('**/api/inventory/state',async route=>{
      if(++reads!==1){await route.continue();return;}
      const response=await route.fetch();assert.equal(response.status(),200);started();await hold;
      if(fail)await route.abort('failed');else await route.fulfill({response});finished();
    });
    await page.evaluate(()=>requestRackAccessoryDeletion('shelf-a'));await seen;
    await page.evaluate(()=>{closeModal(true);openRackModal();});
    await page.locator('#rack-name').fill('Fictional Unrelated Rack Draft');await page.locator('#rack-name').focus();
    release();await done;await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert.equal(await page.locator('#rack-name').inputValue(),'Fictional Unrelated Rack Draft');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'rack-name');
    assert.equal(await page.locator('#rack-shelf-removal-form').isVisible(),false);
    assert.deepEqual(savedRecords(await state(page)),savedBefore);
    await page.evaluate(()=>closeModal(true));await page.unroute('**/api/inventory/state');
  }
  // Creating a shelf from an open Device editor keeps the unsaved form and reservation.
  await page.evaluate(() => {switchTab('devices'); openDeviceModal('shelf');});
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-mount-type option:checked').innerText(), 'On A Shelf');
  assert.equal(await page.locator('#dev-mount-type option').filter({hasText: /^On A Shelf$/}).count(), 1);
  await page.locator('#dev-name').fill('Unsaved printer name');
  const reservations = (await state(page)).deviceEditors;
  await page.setViewportSize({width:390,height:844});
  await page.locator('[data-action="create-rack-shelf-from-device"]').click();
  await page.locator('#rack-accessory-form').waitFor();
  await page.locator('#rack-accessory-form [name="name"]').fill('Unsaved Shelf');
  await layout.measure(page,'shelf');
  await page.locator('#rack-accessory-form [data-action="close-modal"]').click();
  await page.getByRole('button', {name: 'Discard Changes', exact: true}).click();
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-name').inputValue(), 'Unsaved printer name');
  assert.deepEqual((await state(page)).deviceEditors, reservations);
  await page.locator('[data-action="create-rack-shelf-from-device"]').click();
  await page.locator('#rack-accessory-form [name="name"]').fill('Replacement Shelf');
  await page.locator('#rack-accessory-form [name="startU"]').selectOption('8');
  await submit(page, '#rack-accessory-form');
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-name').inputValue(), 'Unsaved printer name');
  const selected = await page.locator('#dev-rack-shelf').inputValue();
  assert.equal(accessoryById(await state(page), selected).name, 'Replacement Shelf');
  assert.deepEqual((await state(page)).deviceEditors, reservations);
  await closeEditor(page);
  await page.setViewportSize({width:1440,height:950});
  const before = savedRecords(await state(page));
  await page.evaluate(() => requestRackAccessoryDeletion('shelf-a'));
  const removal = page.locator('#rack-shelf-removal-form');
  await removal.waitFor();
  const choice = removal.locator('[data-shelf-device-choice="shelf"]');
  const previousToast = await page.locator('#toast-message').textContent();
  await removal.getByRole('button', {name:'Confirm Shelf Removal', exact:true}).click();
  await removal.locator('#rack-field-error').getByText('Choose what to do with this device.', {exact:true}).waitFor();
  assert.equal(await choice.getAttribute('aria-invalid'), 'true');
  assert.equal(await choice.getAttribute('aria-describedby'), 'rack-field-error');
  assert.equal(await choice.evaluate(field => field === document.activeElement), true);
  assert.equal(await page.locator('#toast-message').textContent(), previousToast);
  await choice.selectOption(`shelf:${selected}`);
  assert.equal(await removal.locator('#rack-field-error').count(), 0);
  await layout.measure(page,'removal');
  await closeEditor(page);
  assert.deepEqual(savedRecords(await state(page)), before);
  await page.evaluate(() => requestRackAccessoryDeletion('shelf-a'));
  await page.locator('[data-shelf-device-choice="shelf"]').selectOption(`shelf:${selected}`);
  await submit(page, '#rack-shelf-removal-form');
  await persisted(page, inventory => !accessoryById(inventory, 'shelf-a') && deviceById(inventory, 'shelf').rackShelfAccessoryId === selected, 'Reviewed shelf removal');
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  assert.equal(deviceById(await state(page), 'shelf').name, 'Shelf Printer');
  // The same visible shelf choice supports standalone and rack-associated placement.
  await page.evaluate(() => openDeviceModal('shelf'));
  await page.locator('#device-editor-form').waitFor();
  await page.locator('#dev-shelf-rack').selectOption('');
  await page.locator('#device-editor-form').evaluate(form=>form.requestSubmit());
  const detached = deviceById(await persisted(page, inventory=>deviceById(inventory,'shelf').mountType==='Shelf Mounted','Standalone shelf save'), 'shelf');
  assert.equal(detached.rackId, '');
  assert.equal(detached.rackShelfAccessoryId, '');
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.evaluate(() => openDeviceModal('shelf'));
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-mount-type option:checked').innerText(), 'On A Shelf');
  await page.locator('#dev-shelf-rack').selectOption(accessoryById(await state(page),selected).rackId);
  await page.locator('#dev-rack-shelf').selectOption(selected);
  await page.locator('#device-editor-form').evaluate(form=>form.requestSubmit());
  const attached = deviceById(await persisted(page, inventory=>deviceById(inventory,'shelf').rackShelfAccessoryId===selected,'Rack shelf save'), 'shelf');
  assert.equal(attached.mountType, 'Tabletop / Shelf Mounted');
  for(const field of ['face','rackUStart','rackUEnd','rackUHeight']) assert.equal(attached[field], null);
  await page.locator('#modal-container').waitFor({state:'hidden'});
  layout.finish();
}

async function checkAccessAndReservations(session, rackId) {
  const {page, context, address} = session;
  const reader = await openAccountContext(session, 'racks');
  const editor = await openAccountContext(session, 'editor');
  try {
    const readerPage = await reader.newPage();
    await readerPage.goto(`${address}/inventory`);
    await readerPage.locator('#app[aria-busy="false"]').waitFor();
    await openRack(readerPage, rackId);
    assert.equal(await readerPage.locator('[data-action="place-rack-item"]:visible').count(), 0);
    assert.equal(await readerPage.locator('[data-action="add-vertical-rack-accessory"]:visible').count(), 0);
    assert.ok(!await readerPage.evaluate(() => rackPersistenceBridge.canEdit()));
    assert.equal(await readerPage.locator('[data-action="delete-rack-accessory"]:visible').count(), 0);
    const panel = (await state(page)).rackAccessories.find(item => item.rackId === rackId && item.type === 'patch');
    await post(reader, address, '/api/inventory/record/delete',
      {collection: 'rackAccessories', id: panel.id, expectedRecord: panel}, false);
    assert.deepEqual(accessoryById(await state(page), panel.id), panel);
    const visible = await state(readerPage);
    assert.ok(!('devices' in visible));
    assert.ok(!JSON.stringify(visible).includes('rack-test-fixed'));
    // A second user cannot start editing the same device or overwrite its placement.
    const route = '/api/devices/edit/start', deviceId = 'rack-test-fixed';
    const ownerGrant=await post(context, address, route, {deviceId, section: 'Racks',reservationVersion:1});
    try {
      const reserved = await state(page);
      const rejected = await post(editor, address, route, {deviceId, section: 'Devices',reservationVersion:1}, false);
      // The Devices-only editor must not receive details of restricted inventory conflicts.
      assert.deepEqual(rejected, {error: 'Inventory operation could not be completed. Check your access and submitted values.'});
      assert.deepEqual(await post(editor,address,'/api/devices/edit/cancel',
        {deviceId,section:'Devices',reservationId:ownerGrant.reservationId}),{status:'not_current'});
      const after = await state(page);
      assert.deepEqual(after.deviceEditors, reserved.deviceEditors);
      assert.deepEqual(savedRecords(after), savedRecords(reserved));
    } finally {
      assert.deepEqual(await post(context,address,'/api/devices/edit/cancel',
        {deviceId,section:'Racks',reservationId:ownerGrant.reservationId}),{status:'released'});
    }
    const editorGrant=await post(editor, address, route, {deviceId, section: 'Devices',reservationVersion:1});
    assert.deepEqual(await post(editor,address,'/api/devices/edit/cancel',
      {deviceId,section:'Devices',reservationId:editorGrant.reservationId}),{status:'released'});
  } finally { await reader.close(); await editor.close(); }
  await openRack(page, rackId);
}

async function checkRemoval(page, rackId, accessories) {
  const before = savedRecords(await state(page));
  await page.evaluate(id => deleteRack(id), rackId);
  assert.match(await page.locator('#toast-message').innerText(), /remove mounted devices and accessories first/);
  assert.deepEqual(savedRecords(await state(page)), before);
  const confirmation = {
    root: '#remove-confirm[role="alertdialog"][aria-modal="true"] > div', required: '#rack-remove-title',
    role: 'Rack accessory removal', source: 'interface/screens/racks.html', cap: 448, gutter: 16,
    rules: () => ({
      '#rack-remove-title': {text: 'Remove Rack Accessory?', reachable: true},
      '#remove-cancel': {...rackAction, text: 'Keep Accessory', contrast: true},
      '#remove-accept': {...rackAction, text: 'Remove Accessory', contrast: true}
    })
  };
  const layout = layoutSuite({direct: confirmation, editor: confirmation});
  // Exercise the confirmation directly from the rack and from the vertical accessory editor.
  for (const accessory of [accessories.panel, accessories.rail]) {
    await openRack(page, rackId, accessory.face);
    const nested = accessory.id === accessories.rail.id;
    if (nested) {
      await page.locator(`[data-vertical-accessory="${accessory.id}"]`).press('Enter');
      await page.locator('#rack-accessory-form').waitFor();
    }
    const trigger = nested ? page.locator('#rack-accessory-remove-button')
      : page.locator(`[data-rack-accessory="${accessory.id}"] [data-action="delete-rack-accessory"]`);
    const keep = page.locator('#remove-cancel');
    const remove = page.locator('#remove-accept');
    const unchanged = savedRecords(await state(page));
    await trigger.press('Enter');
    await keep.waitFor();
    await layout.measure(page, nested ? 'editor' : 'direct');
    assert.ok(await keep.evaluate(button => button === document.activeElement));
    for (const [key, target] of [
      ['Tab', remove], ['Tab', keep], ['Shift+Tab', remove], ['Shift+Tab', keep]
    ]) {
      await page.keyboard.press(key);
      assert.ok(await target.evaluate(button => button === document.activeElement));
    }
    await page.keyboard.press('Enter');
    await page.locator('#remove-confirm').waitFor({state: 'detached'});
    assert.ok(await trigger.evaluate(button => button === document.activeElement));
    assert.deepEqual(savedRecords(await state(page)), unchanged);
    await trigger.press('Enter');
    await page.keyboard.press('Escape');
    await page.locator('#remove-confirm').waitFor({state: 'detached'});
    assert.ok(await trigger.evaluate(button => button === document.activeElement));
    assert.deepEqual(savedRecords(await state(page)), unchanged);
    await trigger.press('Enter');
    await page.keyboard.press('Tab');
    assert.ok(await remove.evaluate(button => button === document.activeElement));
    await page.keyboard.press('Enter');
    const saved = await persisted(page, inventory => !accessoryById(inventory, accessory.id), 'Confirmed accessory removal');
    assert.deepEqual(saved.rackAccessories, unchanged.rackAccessories.filter(item => item.id !== accessory.id));
    assert.deepEqual(saved.devices, unchanged.devices);
    assert.deepEqual(saved.racks, unchanged.racks);
    await page.waitForFunction(id => !appState.rackAccessories.some(item => item.id === id), accessory.id);
    await page.locator('#modal-container').waitFor({state: 'hidden'});
  }
  layout.finish();
  for (const id of ['rack-test-moving', 'rack-test-fixed']) {
    const original = deviceById(await state(page), id);
    await page.evaluate(id => unassignDevice(id), id);
    const inventory = await persisted(page, inventory => deviceById(inventory, id).rackId === '', 'Unmounting keeps the device');
    const device = deviceById(inventory, id);
    assert.equal(device.location, original.location);
    assert.equal(device.name, original.name);
    assert.equal(device.mountType, 'Unknown');
  }
  page.once('dialog', dialog => dialog.dismiss());
  await page.evaluate(id => deleteRack(id), rackId);
  assert.ok((await state(page)).racks.some(rack => rack.id === rackId));
  page.once('dialog', dialog => dialog.accept());
  await page.evaluate(id => deleteRack(id), rackId);
  await persisted(page, inventory => !inventory.racks.some(rack => rack.id === rackId), 'Empty rack removal');
}

async function checkRecordedPortableShelf(session) {
  const {page,context,address}=session;
  // Use an isolated historical fixture rather than create a newly prohibited placement.
  session.python(`
import sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("UPDATE inventory_devices SET record_json=json_set(record_json,'$.type','Laptop','$.status','Active') WHERE id='shelf'")
`, [path.join(session.tmp,'inventory.sqlite3')]);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  const original=deviceById(await state(page),'shelf');
  const originalShelves=(await state(page)).rackAccessories;
  async function open(target=page){
    await target.evaluate(()=>{switchTab('devices');openDeviceModal('shelf');});
    await target.locator('#device-editor-form').waitFor();
    assert.ok(await target.locator('#device-form-mounting-options').isHidden());
  }
  await open();
  const recorded=page.locator('#device-recorded-rack-shelf');
  assert.ok(await recorded.isVisible());
  assert.equal(await recorded.locator('#dev-shelf-rack').inputValue(),'rack');
  assert.equal(await recorded.locator('#dev-rack-shelf').inputValue(),'shelf-a');
  assert.ok(await recorded.locator('[data-action="create-rack-shelf-from-device"]').isHidden());
  await recorded.locator('#dev-remove-recorded-shelf').click();
  assert.equal(await recorded.locator('#dev-shelf-rack').inputValue(),'');
  await closeEditor(page);
  assert.deepEqual(deviceById(await state(page),'shelf'),original);
  // Device editing without Racks access must not expose or change the recorded shelf.
  const restricted=await openAccountContext(session,'editor');
  try{
    const other=await restricted.newPage();
    await other.goto(address+'/inventory');
    await other.locator('#app[aria-busy="false"]').waitFor();
    await open(other);
    assert.ok(await other.locator('#device-recorded-rack-shelf').isHidden());
    await closeEditor(other);
  }finally{await restricted.close();}
  await post(context,address,'/api/settings/features',{feature:'racks',enabled:false,confirmDisable:true});
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await open();
  assert.ok(await recorded.isHidden());
  await page.locator('#dev-name').fill('Historical portable shelf');
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  await persisted(page,inventory=>deviceById(inventory,'shelf')?.name==='Historical portable shelf','Edit portable with Racks disabled');
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await post(context,address,'/api/settings/features',{feature:'racks',enabled:true});
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  const retained=deviceById(await state(page),'shelf');
  for(const key of ['mountType','rackId','rackShelfAccessoryId','face','rackUStart','rackUEnd','rackUHeight','location'])
    assert.deepEqual(retained[key],original[key],key);
  await open();
  await recorded.locator('#dev-shelf-rack').selectOption('rack-b');
  await recorded.locator('#dev-rack-shelf').selectOption('shelf-b');
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  await persisted(page,inventory=>deviceById(inventory,'shelf')?.rackShelfAccessoryId==='shelf-b','Move recorded portable shelf');
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await open();
  await recorded.locator('#dev-remove-recorded-shelf').click();
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  const saved=await persisted(page,inventory=>deviceById(inventory,'shelf')?.mountType==='Not Applicable','Remove recorded portable shelf');
  assert.equal(deviceById(saved,'shelf').rackId,'');
  assert.equal(deviceById(saved,'shelf').rackShelfAccessoryId,'');
  assert.equal(deviceById(saved,'shelf').status,'Active');
  assert.deepEqual(saved.rackAccessories,originalShelves);
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await open();
  assert.equal(await recorded.count(),0);
  await closeEditor(page);
}

async function checkRacks(session) {
  await checkRackFieldFeedback(session.page);
  await checkNativeControls(session);
  await checkOverview(session.page);
  const rackId = await checkRackEditor(session.page);
  await checkPlacement(session, rackId);
  const accessories = await checkAccessories(session.page, rackId);
  await checkRackNavigation(session.page, rackId);
  await checkPrinting(session.page, session.context, rackId);
  await checkShelfEditor(session.page);
  await checkAccessAndReservations(session, rackId);
  await checkRemoval(session.page, rackId, accessories);
  // Load a historical malformed height through the normal Rack read path.
  const height = 'Old <height>';
  session.python(`
import json, sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    rack = {'id': 'legacy-height', 'name': 'Historical Rack', 'heightU': sys.argv[2], 'location': ''}
    db.execute("INSERT INTO inventory_racks VALUES (?,?,?)", (rack['id'], json.dumps(rack), 100))
`, [path.join(session.tmp, 'inventory.sqlite3'), height]);
  await session.page.reload();
  await session.page.locator('#app[aria-busy="false"]').waitFor();
  await openRack(session.page, 'legacy-height');
  const footer = session.page.locator('.rack-elev-bottom');
  assert.match(await footer.innerText(), /Old <height>U/);
  assert.equal(await footer.locator('height').count(), 0);
  assert.equal((await state(session.page)).racks.find(rack => rack.id === 'legacy-height').heightU, height);
  // Rack Settings refreshes inventory, so use the saved legacy blank location here.
  await session.page.getByRole('tab', {name: 'Rack Settings'}).click();
  const location = session.page.locator('.rack-editor-grid > div').filter({has: session.page.locator('dt').filter({hasText: /^Location$/})});
  assert.equal(await location.locator('dd').innerText(), 'Not Recorded');
}

async function checkRackFieldFeedback(page) {
  const before = await state(page);
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>{caffootSetTheme('dark');openRackModal();});
  const form=page.locator('form[data-form-action="rack"]');
  const error=form.locator('#rack-field-error');
  assert.ok(await page.getByRole('heading',{name:'Add Network Rack',exact:true}).isVisible());
  assert.equal(await form.locator('#rack-location').inputValue(),'');
  const toast=await page.locator('#toast-message').textContent();
  await form.locator('#rack-width').fill('0');await form.locator('#rack-depth').fill('-1');
  await form.evaluate(element=>element.requestSubmit());
  for(const id of ['rack-name','rack-width','rack-depth'])assert.equal(await form.locator('#'+id).getAttribute('aria-invalid'),'true');
  assert.equal(await error.innerText(),'Enter a rack name.');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'rack-name');
  assert.equal(await form.locator('#rack-name').getAttribute('aria-describedby'),'rack-field-error');
  assert.equal(await page.locator('#toast-message').textContent(),toast);
  await form.locator('#rack-width').fill('601');
  assert.equal(await form.locator('#rack-width').getAttribute('aria-invalid'),null);assert.equal(await form.locator('#rack-depth').getAttribute('aria-invalid'),'true');
  await form.locator('#rack-depth').fill('800');await form.locator('#rack-name').fill('   ');
  assert.equal(await error.innerText(),'Enter a rack name.');
  await form.locator('#rack-name').fill('Fictional rack draft');
  assert.equal(await error.count(),0);
  await form.locator('#rack-location').selectOption('__caffoot_create_location__');
  const newLocation=form.locator('#rack-new-location');
  await form.evaluate(element=>element.requestSubmit());
  assert.match(await error.innerText(),/Enter a location name/);
  await newLocation.fill('Office');assert.match(await error.innerText(),/location already exists/);
  await newLocation.fill('   ');assert.match(await error.innerText(),/Enter a location name/);
  await newLocation.fill('OFFICE');assert.match(await error.innerText(),/location already exists/);
  await newLocation.fill('Fictional new location');assert.equal(await error.count(),0);
  await form.locator('#rack-location').selectOption('Unknown');
  await form.locator('#rack-height').selectOption('custom');
  await form.locator('#rack-height-custom').fill('101');
  await form.evaluate(element=>element.requestSubmit());
  assert.equal(await error.innerText(),'Enter a whole rack height from 1 to 100 U.');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'rack-height-custom');
  assert.equal(await form.locator('#rack-name').inputValue(),'Fictional rack draft');
  assert.deepEqual((await state(page)).racks,before.racks);
  await closeEditor(page);
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(()=>caffootSetTheme('light'));
}

// Firefox and WebKit run the checks that depend on their native form controls.
// Chromium also checks the remaining Rack interface, including direct downloads.
module.exports.runNative = () => run(checkNativeControls, {profile: 'placement'}).then(()=>run(checkRackViewport));
if (require.main === module) {
  run(checkConnectedInstallation)
    .then(()=>run(checkPortDrafts))
    .then(()=>run(checkConnectionPrompts))
    .then(() => run(checkShelfConnections, {profile:'placement'}))
    .then(() => run(checkRacks, {profile: 'placement'}))
    .then(() => run(checkRecordedPortableShelf, {profile: 'placement'}))
    .then(() => run(checkRackLayout))
    .catch(error => {console.error(error); process.exitCode = 1;});
}

module.exports.checkRackViewport=checkRackViewport;
module.exports.checkConnectedInstallation=checkConnectedInstallation;

module.exports.checkRacks=checkRacks;
module.exports.checkVerticalPduDrag=checkVerticalPduDrag;

module.exports.checkRackStartSelection=checkRackStartSelection;

async function checkRackPendingSave({page,context,address}) {
  const endpoint=address+'/api/inventory/record/save';
  const original=await state(page);
  for(const theme of ['light','dark'])for(const width of [1440,390,320]){
    const rackId='pending-'+theme+'-'+width;
    await post(context,address,'/api/inventory/record/save',{collection:'racks',id:rackId,
      record:{...original.racks[0],id:rackId,name:rackId,heightU:20}});
    await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
    await page.setViewportSize({width,height:950});
    await page.evaluate(theme=>caffootSetTheme(theme),theme);
    await openRack(page,rackId);
    for(const reject of [false,true]){
      await page.evaluate(id=>openRackSlotPlacementDialog(id,8,'accessory'),rackId);
      const form=page.locator('#rack-placement-form');
      await form.locator('#place-accessory-type').selectOption('blank');
      await form.locator('#place-height').fill('1');
      if(!reject)await form.locator('#assign-u-start').selectOption('8');
      else await form.locator('#assign-u-start').selectOption('10');
      const name=rackId+(reject?'-rejected':'-saved');
      await form.locator('#place-accessory-name-input').fill(name);
      const disabled=await form.locator('input,select,button').evaluateAll(nodes=>nodes.map(n=>[n.id||n.name||n.textContent,n.disabled]));
      let release,entered;let requests=0;
      const gate=new Promise(resolve=>release=resolve);
      const pending=new Promise(resolve=>entered=resolve);
      await page.route(endpoint,async route=>{requests++;entered();await gate;await route.continue();},{times:1});
      const response=page.waitForResponse(r=>r.url()===endpoint&&r.request().method()==='POST');
      await form.locator('[type="submit"]').click();await pending;
      try{
        assert.equal(await form.getAttribute('data-saving'),'true');
        assert.equal(await form.locator('input:enabled,select:enabled,button:enabled').count(),0);
        await form.evaluate(form=>form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
        assert.equal(await form.locator('[data-form-error]').innerText(),'');
        assert.doesNotMatch(await form.innerText(),/overlaps another accessory/i);
        assert.equal(requests,1);
        assert.equal((await state(page)).rackAccessories.filter(a=>a.name===name).length,0);
        if(reject)await post(context,address,'/api/inventory/record/save',{collection:'rackAccessories',id:name+'-winner',record:{
          id:name+'-winner',rackId,type:'blank',name:'Concurrent placement',face:'front',startU:10,heightU:1,side:null,portCount:null}});
      }finally{release();}
      assert.equal((await response).status(),reject?400:200);
      if(reject){
        await form.locator('[data-validation-message]').waitFor();
        assert.equal(await form.getAttribute('data-saving'),null);
        assert.deepEqual(await form.locator('input,select,button').evaluateAll(nodes=>nodes.map(n=>[n.id||n.name||n.textContent,n.disabled])),disabled);
        assert.equal(await form.locator('#place-accessory-name-input').inputValue(),name);
        assert.equal((await state(page)).rackAccessories.filter(a=>a.name===name).length,0);
        await closeEditor(page);
      }else{
        await page.locator('#modal-container').waitFor({state:'hidden'});
        assert.equal((await state(page)).rackAccessories.filter(a=>a.name===name).length,1);
      }
    }
    console.log('Rack pending Save passed: '+theme+' '+width+' px, success and genuine concurrent rejection');
  }
}
module.exports.checkRackPendingSave=checkRackPendingSave;

module.exports.checkShelfEditor=checkShelfEditor;

module.exports.checkRackFieldFeedback=checkRackFieldFeedback;

module.exports.checkAccessAndReservations=checkAccessAndReservations;

module.exports.checkShelfRemovalCompletion=checkShelfRemovalCompletion;

// The accessory journeys use the same signed-in contexts and Rack controls.
module.exports.rackControls = {accessoryById, savedRecords, submit, closeEditor, openRack, selectOverview,
  post, openAccountContext, rackDialog};
