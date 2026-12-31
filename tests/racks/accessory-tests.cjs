// Check saved accessory specifications and availability with genuine account permissions.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {run, state} = require('../fixtures/browser-session.cjs');
const {layoutSuite} = require('../fixtures/ui-layout.cjs');
const {checkRackStartSelection, checkRackPendingSave, checkShelfRemovalCompletion,
  checkVerticalPduDrag, rackControls} = require('./rack-tests.cjs');
const {accessoryById, savedRecords, submit, closeEditor, openRack, selectOverview,
  post, openAccountContext, rackDialog} = rackControls;

async function prepareAccessoryReview({context, address, python, tmp}) {
  const rack = {id:'workshop', name:'Workshop', heightU:42, location:'Rack Room', type:'Floor Standing'};
  await post(context, address, '/api/inventory/record/save', {collection:'racks', id:rack.id, record:rack});
  // Only the disposable fixture may contain these already-saved specifications.
  python(`
import json, sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    for ordinal, (kind, height, start, ports) in enumerate([('patch', 1, 1, 16), ('blank', 13, 2, None)], 2):
        item = dict(id=kind, type=kind, name='Workshop '+kind, rackId='workshop', face='front',
                    side=None, startU=start, heightU=height, portCount=ports)
        db.execute('INSERT INTO inventory_rack_accessories(id,rack_id,record_json,ordinal) VALUES(?,?,?,?)',
                   (kind, 'workshop', json.dumps(item), ordinal))
`, [path.join(tmp,'inventory.sqlite3')]);
  for (const side of ['left','right']) {
    await post(context, address, '/api/devices/create', {record:{
      id:'restricted-'+side, name:'Workshop Supply '+side, type:'PDU', status:'Active',
      location:'Rack Room', primaryIp:'', mountType:'Rack Mounted', rackId:'rack',
      pduMountingOrientation:'Vertical (0U)', face:'rear', rackSide:side,
      rackUStart:2, rackUHeight:4, rackUEnd:5, typeDetails:{pduType:'Metered'}
    }});
  }
}

async function saveAccessoryForm(page, form, status) {
  const saved = page.waitForResponse(r=>r.url().endsWith('/api/inventory/record/save'));
  await form.locator('[type="submit"]').click();
  const response = await saved;
  assert.equal(response.status(), status, await response.text());
  if (status === 200) await page.locator('#modal-container').waitFor({state:'hidden'});
  return response;
}

async function checkSavedAccessories({page}) {
  const layout = layoutSuite({
    panel:rackDialog('#rack-port-field',{'[name="portCount"]':{count:1}}),
    tall:rackDialog('#rack-accessory-form',{'[name="heightU"]':{count:1}}),
    invalid:rackDialog('#rack-field-error',{'#rack-field-error':{count:1,contrast:true}})
  });
  const form = page.locator('#rack-accessory-form');
  const height = form.locator('[name="heightU"]');
  const ports = form.locator('[name="portCount"]');
  const open = async id=>{
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    await openRack(page,'workshop');
    await page.locator('[data-rack-accessory="'+id+'"] [data-action="edit-rack-accessory"]').click();
    await form.waitFor();
  };
  for (const id of ['patch','blank']) {
    await open(id);
    const original = accessoryById(await state(page),id);
    const name = id==='patch' ? 'Workshop patch panel' : 'Workshop blanking panel';
    await form.locator('[name="name"]').fill(name);
    await saveAccessoryForm(page,form,200);
    await open(id);
    assert.deepEqual(accessoryById(await state(page),id),{...original,name});
    assert.equal(await form.locator('[name="name"]').inputValue(),name);
    assert.equal(await height.inputValue(),String(original.heightU));
    if (id==='patch') {
      assert.equal(await ports.inputValue(),'16');
      await layout.measure(page,'panel');
      await ports.selectOption('48');
    } else {
      await layout.measure(page,'tall');
      await height.fill('14');
      await submit(page,'#rack-accessory-form');
      await form.locator('#rack-field-error').waitFor();
      assert.match(await form.locator('#rack-field-error').innerText(),/1 to 12 U/);
      assert.equal(await height.inputValue(),'14');
      assert.ok(await form.locator('#rack-position-hint').isHidden());
      assert.deepEqual(accessoryById(await state(page),id),{...original,name});
      await layout.measure(page,'invalid');
      await height.fill('12');
    }
    await saveAccessoryForm(page,form,200);
    await open(id);
    assert.deepEqual(accessoryById(await state(page),id),{...original,name,
      ...(id==='patch'?{portCount:48}:{heightU:12})});
    if (id==='patch') assert.deepEqual(await ports.locator('option').allTextContents(),['12 Ports','24 Ports','48 Ports']);
    else assert.equal(await height.inputValue(),'12');
    await closeEditor(page);
  }
  await page.locator('[data-action="place-rack-item"][data-u="16"]').click();
  await page.locator('#place-item-type').selectOption('accessory');
  await page.locator('#place-accessory-type').selectOption('patch');
  assert.deepEqual(await page.locator('#place-port-count option').allTextContents(),['12 Ports','24 Ports','48 Ports']);
  assert.equal(await page.locator('#place-port-count').inputValue(),'24');
  await page.locator('#place-port-count').selectOption('12');
  await page.locator('#place-height').fill('13');
  await submit(page,'#rack-placement-form');
  await page.locator('#rack-field-error').waitFor();
  assert.match(await page.locator('#rack-field-error').innerText(),/1 to 12 U/);
  assert.equal(await page.locator('#place-height').inputValue(),'13');
  await page.locator('#place-height').fill('12');
  await saveAccessoryForm(page,page.locator('#rack-placement-form'),200);
  assert.ok((await state(page)).rackAccessories.some(a=>a.rackId==='workshop' && a.startU===16 &&
    a.heightU===12 && a.type==='patch' && a.portCount===12));
  layout.finish();
  console.log('Saved 16 ports and 13U survived rename and reopening. Changed and new limits passed.');
}

async function checkRestrictedAvailability(session) {
  const note = 'Without Devices access, availability is provisional.';
  const layout = layoutSuite({
    rail:rackDialog('#rack-position-hint',{'#rack-position-hint:not(:empty)':{count:1,contrast:true}}),
    centre:rackDialog('#rack-assignment-position',{'#rack-assignment-position:not(:empty)':{count:1,contrast:true}})
  });
  const limited = await openAccountContext(session,'rackEditor');
  const editor = await limited.newPage();
  editor.on('pageerror', error=>session.errors.push(error.message));
  await editor.goto(session.address+'/inventory');
  await editor.locator('#app[aria-busy="false"]').waitFor();
  const inventory = await state(editor);
  assert.equal(Object.hasOwn(inventory,'devices'),false);
  assert.doesNotMatch(JSON.stringify(inventory),/Workshop Supply|Mounted Switch|restricted-left|restricted-right/);
  for (const page of [session.page, editor]) {
    const restricted = page===editor;
    await selectOverview(page,'capacity');
    assert.equal((await page.locator('#main-content').innerText()).includes(note),restricted);
    await page.evaluate(()=>{activeRackSection='inventory';isRackDetailOpen=false;renderContent();});
    assert.equal((await page.locator('#main-content').innerText()).includes(note),restricted);
    await openRack(page,'rack','rear');
    assert.equal((await page.locator('#main-content').innerText()).includes(note),restricted);
    const download = page.waitForEvent('download');
    await page.evaluate(()=>printRackElevation('rack'));
    const pdf = fs.readFileSync(await (await download).path()).toString('latin1');
    assert.equal(pdf.split(note).length-1,restricted?2:0);
    for (const name of ['Workshop Supply left','Workshop Supply right','Mounted Switch']) {
      assert.equal(pdf.includes(name) || pdf.includes(Buffer.from(name,'utf16le').swap16().toString('hex')), !restricted);
    }
    for (const side of ['left','right',null]) {
      if (side) {
        await page.locator('.vertical-rack-accessory-rail[data-side="'+side+'"] [data-action="add-vertical-rack-accessory"]').click();
      } else {
        await page.locator('[data-action="place-rack-item"][data-u="1"]').click();
        await page.locator('#place-item-type').selectOption('accessory');
      }
      const form = page.locator(side?'#rack-accessory-form':'#rack-placement-form');
      const start = form.locator('[name="startU"]');
      const hint = form.locator(side?'#rack-position-hint':'#rack-assignment-position');
      const choices = await start.locator('option').evaluateAll(items=>items.map(o=>o.value).filter(Boolean));
      if (!restricted) {
        assert.ok(!choices.includes('2') && choices.includes('7'));
        if (side) assert.match(await hint.innerText(),/8 available starting positions/);
        else assert.equal(await hint.textContent(),'');
        await closeEditor(page);
        continue;
      }
      assert.deepEqual(choices,Array.from({length:12},(_,i)=>String(i+1)));
      // This is a sentence of guidance. Only labels take the Title Case check.
      assert.equal(await hint.innerText(),note);
      assert.ok((await start.getAttribute('aria-describedby')).split(' ').includes(await hint.getAttribute('id')));
      if (side!=='right') await layout.measure(page,side?'rail':'centre');
      const name = 'Test '+(side||'centre');
      await form.locator(side?'[name="name"]':'[name="accessoryName"]').fill(name);
      const before = savedRecords(await state(session.page));
      await start.selectOption('2',{force:true});
      const rejected = await saveAccessoryForm(page,form,400);
      assert.doesNotMatch(await rejected.text(),/Workshop Supply|Mounted Switch|restricted-|U2|overlap/i);
      await form.getByText(/Check your access and submitted values/).waitFor();
      assert.deepEqual(savedRecords(await state(session.page)),before);
      assert.equal(await start.inputValue(),'2');
      await start.selectOption('7',{force:true});
      await saveAccessoryForm(page,form,200);
      const record = (await state(session.page)).rackAccessories.find(a=>a.name===name);
      assert.deepEqual([record.rackId,record.face,record.side,record.startU],['rack','rear',side,7]);
    }
  }
  await limited.close();
  layout.finish();
  console.log('Racks Edit without Devices Read, both rails and centre, occupied and free saves passed.');
}

// Nine or more choices use the searchable control, including inside a modal dialog.
async function prepareConnectionChoices({context,address}) {
  const send=(route,data)=>post(context,address,route,data);
  for(let i=1;i<=8;i++)await send('/api/inventory/device-catalogue/change',{
    kind:'location',operation:'add',oldName:'',newName:'Bay '+i,expectedDevices:[],expectedRacks:[]});
  for(const [id,type,typeDetails] of [['supply','PDU',{pduOutletCount:16}],['battery','UPS',{powerOutlets:14}],
    ['office','Switch',{portCount:12,powerInputCount:2}]]){
    await send('/api/devices/create',{record:{name:'Workshop '+type,id,location:'Office',type,status:'Active',
      primaryIp:'',mountType:'On A Desk',typeDetails}});
  }
  const record={id:'rail',rackId:'rack-1',type:'pdu_vertical',name:'Rear Supply',face:'rear',
    side:'left',startU:1,heightU:4,portCount:null,pduOutletCount:12};
  await send('/api/inventory/record/save',{collection:'rackAccessories',id:record.id,record});
  await send('/api/inventory/sockets',{kind:'wallPower',location:'Bay 2',references:['Bench A']});
}

async function checkConnectionChoices({page}) {
  const dialog=page.locator('dialog.device-port-prompt[open]');
  const field=key=>dialog.locator('[data-input="'+key+'"]');
  const trigger=key=>dialog.locator('[data-input="'+key+'"] + .caffoot-select-host .caffoot-search-trigger');
  const apply=dialog.locator('[data-prompt-edit="apply"]');
  const cancel=dialog.locator('[data-prompt-edit="cancel"]');
  const connect=key=>page.locator('[data-connect="'+key+'"]');
  const reload=async()=>{
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    return (await state(page)).connections;
  };
  const choose=async(key,name,keyboard)=>{
    const button=trigger(key);
    if(keyboard)await button.press('Enter');
    else await button.click();
    const picker=dialog.locator('.caffoot-search-popup:visible');
    const search=picker.getByRole('searchbox');
    await search.waitFor();
    assert.ok(await search.evaluate(e=>e===document.activeElement));
    await search.fill(name);
    const option=picker.getByRole('option',{name,exact:true});
    await option.scrollIntoViewIfNeeded();
    assert.ok(await option.evaluate(el=>{
      const box=el.getBoundingClientRect();
      return document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)===el;
    }));
    if(keyboard){
      await search.press('ArrowDown');
      assert.ok(await option.evaluate(e=>e===document.activeElement));
      await page.keyboard.press('Enter');
    } else await option.click();
    await picker.waitFor({state:'hidden'});
    assert.equal(await field(key).locator('option:checked').innerText(),name);
    assert.ok(await button.evaluate(e=>e===document.activeElement));
  };
  const wall=async()=>{
    await field('mode').press('w');
    assert.equal(await field('mode').inputValue(),'wall');
    await choose('location','Bay 2',true);
  };
  await openRack(page,'rack-1','rear');
  await page.evaluate(()=>openRackAccessoryEditor('rack-1',1,'rail'));
  await connect('power:0').click();
  await field('peer').press('w');
  await trigger('number').click();
  await page.keyboard.press('Escape');
  assert.ok(await trigger('number').evaluate(e=>e===document.activeElement));
  await choose('number','Outlet 12',false);
  await apply.click();
  await saveAccessoryForm(page,page.locator('#rack-accessory-form'),200);
  const saved=await reload();
  assert.ok(saved.links.some(l=>l.source.device==='supply'&&l.source.number===12&&l.target.accessory==='rail'));

  await page.evaluate(()=>{switchTab('devices');openDeviceModal('office');});
  await page.locator('#device-form-tab-hardware').click();
  await connect('power:1').click();
  await field('peer').press('w');
  assert.equal(await field('number').locator('option[value="12"]').count(),0);
  await field('mode').press('u');
  await field('peer').press('w');
  await choose('number','Outlet 13',true);
  await cancel.click();
  assert.deepEqual((await state(page)).connections.links,saved.links);
  await connect('power:1').click();
  await wall();
  await field('socket').pressSequentially('Bench A');
  assert.equal(await dialog.locator('[data-socket-state]').innerText(),'Available');
  await apply.click();
  await connect('power:2').click();
  await wall();
  await field('socket').fill('Bench A');
  await apply.click();
  assert.equal(await field('socket').getAttribute('aria-invalid'),'true');
  await connect('inline').click();
  await field('socket').fill('Bench B');
  await apply.click();
  await page.locator('#device-form-tab-networking').click();
  await connect('network').click();
  await choose('number','Port 11',false);
  await field('mode').press('w');
  await choose('location','Bay 2',false);
  await connect('inline').click();
  await field('socket').fill('Network C');
  await apply.click();
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  await page.locator('#modal-container').waitFor({state:'hidden'});
  const result=await reload();
  assert.equal(result.links.length,saved.links.length+3);
  assert.ok(result.links.some(l=>l.source.device==='office'&&l.source.number===11&&l.target.label==='Network C'));
  for(const [number,label] of [[1,'Bench A'],[2,'Bench B']]){
    assert.ok(result.links.some(l=>l.target.device==='office'&&l.target.number===number&&
      l.source.location==='Bay 2'&&l.source.label===label));
  }
  // Manage Sockets listens for input. Choosing the location must refresh the saved list immediately.
  await page.evaluate(()=>{switchTab('devices');openManageLocationsModal();});
  await connect('sockets').press('Enter');
  // Deliver the catalogue scroll after the nested list opens, even on a fast browser.
  await trigger('location').press('Enter');
  const search=dialog.getByRole('searchbox');
  await search.waitFor();
  await connect('sockets').evaluate(e=>e.closest('.modal-scroll-body').dispatchEvent(new Event('scroll')));
  assert.ok(await search.evaluate(e=>document.activeElement===e));
  await dialog.locator('.device-port-body').evaluate(e=>e.dispatchEvent(new Event('scroll')));
  await search.waitFor({state:'hidden'});
  assert.ok(await trigger('location').evaluate(e=>document.activeElement===e));
  await choose('location','Bay 2',true);
  assert.match(await dialog.locator('[data-sockets]').innerText(),/Network C\s+Connected/);
  await cancel.click();
  await dialog.waitFor({state:'hidden'});
  assert.ok(await connect('sockets').evaluate(e=>e===document.activeElement));
  console.log('Interactive outlet, wall, occupancy and saved connection checks passed.');
}

async function checkAccessoryReview(session) {
  await checkSavedAccessories(session);
  await checkRestrictedAvailability(session);
}

// Share the existing placement checks across the two timed Rack files.
run(checkAccessoryReview, {profile:'placement', prepare:prepareAccessoryReview})
  .then(() => run(checkConnectionChoices, {prepare:prepareConnectionChoices}))
  .then(() => run(checkRackStartSelection, {profile: 'placement'}))
  .then(() => run(checkRackPendingSave, {profile: 'placement'}))
  .then(async()=>{for(const mode of ['success','precommit','failure','unknown'])await run(session=>checkShelfRemovalCompletion(session,mode),{profile:'placement'});})
  .then(() => run(checkVerticalPduDrag, {profile: 'placement'}))
  .catch(error => {console.error(error); process.exitCode = 1;});
