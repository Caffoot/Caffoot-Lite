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
  await send('/api/inventory/sockets',{kind:'wallNetwork',location:'Bay 2',references:['Existing Network']});
  for(const [id,startU,name] of [['backup',6,'Backup Rail'],['wall',11,'Wall Rail']]){
    await send('/api/inventory/record/save',{collection:'rackAccessories',id,record:{...record,id,startU,name}});
  }
  await send('/api/devices/create',{record:{id:'desk',name:'Desk Switch',location:'Office',type:'Switch',
    status:'Active',primaryIp:'',mountType:'On A Desk',typeDetails:{portCount:12,powerInputCount:2}}});
}

async function checkConnectionChoices({page},capture=async()=>{}) {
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
  // Exercise a real press/release with the owning dialog receiving focus in between.
  // Selecting on press alone would also break dragging away to cancel.
  const pointer=async(key,name)=>{
    const button=trigger(key);
    await button.click();
    const popup=dialog.locator('.caffoot-search-popup:visible');
    const option=popup.getByRole('option',{name,exact:true});
    await option.scrollIntoViewIfNeeded();
    const box=await option.boundingBox();
    const previous=await field(key).inputValue();
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
    await page.mouse.down();
    await dialog.evaluate(d=>d.focus({preventScroll:true}));
    assert.ok(await dialog.evaluate(d=>document.activeElement===d));
    assert.equal(await field(key).inputValue(),previous);
    await page.mouse.up();
    await popup.waitFor({state:'hidden'});
    assert.equal(await field(key).locator('option:checked').innerText(),name);
    assert.equal(await button.innerText(),name);
    assert.equal(await button.getAttribute('aria-expanded'),'false');
    assert.ok(await button.evaluate(e=>document.activeElement===e));
  };
  const commit=async()=>{
    assert.equal(await apply.innerText(),'Save');
    await apply.click();
    await dialog.waitFor({state:'hidden'});
    return state(page);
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
  await pointer('number','Outlet 2');
  await capture(page,'outlet');
  await choose('number','Outlet 12',false);
  const immediate=await commit();
  const feed=immediate.connections.links.find(l=>l.target.accessory==='rail');
  assert.equal(feed.source.device,'supply');
  assert.equal(feed.source.number,12);
  assert.ok(await page.evaluate(id=>topology.project({view:'Power',detail:true}).edges.some(e=>e.item?.id===id),feed.id));
  await capture(page,'accessory');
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
  await field('mode').press('w');
  assert.equal(await field('location').inputValue(),'Office');
  await capture(page,'device-default');
  await choose('location','Select Location',true);
  await apply.click();
  assert.equal(await field('location').getAttribute('aria-invalid'),'true');
  await pointer('location','Bay 2');
  assert.notEqual(await field('location').getAttribute('aria-invalid'),'true');
  await field('mode').selectOption('UPS');
  await field('mode').selectOption('wall');
  assert.equal(await field('location').inputValue(),'Bay 2');
  assert.equal(await trigger('location').innerText(),'Bay 2');
  await capture(page,'location');
  await field('socket').pressSequentially('Bench A');
  assert.equal(await dialog.locator('[data-socket-state]').innerText(),'Available');
  const first=await commit();
  assert.ok(first.connections.links.some(l=>l.target.device==='office'&&l.source.label==='Bench A'));
  await connect('power:2').click();
  await wall();
  await field('socket').fill('Bench A');
  await apply.click();
  assert.equal(await field('socket').getAttribute('aria-invalid'),'true');
  assert.equal(await connect('inline').count(),0);
  await field('socket').fill('Bench B');
  await capture(page,'inline');
  const second=await commit();
  assert.ok(second.connections.sockets.some(s=>s.location==='Bay 2'&&s.label==='Bench B'));
  assert.ok(second.connections.links.some(l=>l.target.device==='office'&&l.target.number===2&&l.source.label==='Bench B'));
  await capture(page,'device');
  await page.locator('#device-form-tab-networking').click();
  await connect('network').click();
  await choose('number','Port 11',false);
  await field('mode').press('w');
  assert.equal(await field('location').inputValue(),'Office');
  await choose('location','Bay 2',false);
  assert.equal(await connect('inline').count(),0);
  await field('socket').fill('Network C');
  await capture(page,'new-network');
  const network=await commit();
  assert.ok(network.connections.links.some(l=>l.source.device==='office'&&l.target.label==='Network C'));
  await connect('network').click();
  await choose('number','Port 12',true);
  await wall();
  await apply.click();
  assert.equal(await field('socket').getAttribute('aria-invalid'),'true');
  await field('socket').fill(' network c ');
  await apply.click();
  assert.equal(await field('socket').getAttribute('aria-invalid'),'true');
  assert.deepEqual((await state(page)).connections,network.connections);
  await field('socket').fill(' existing network ');
  assert.equal(await dialog.locator('[data-socket-state]').innerText(),'Available');
  const reused=await commit();
  assert.equal(reused.connections.sockets.length,network.connections.sockets.length);
  assert.ok(reused.connections.links.some(l=>l.source.number===12&&l.target.label==='Existing Network'));
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  await page.locator('#modal-container').waitFor({state:'hidden'});
  const result=await reload();
  assert.equal(result.links.length,saved.links.length+4);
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
  await reload();
  const rail=async(id,start)=>{
    await openRack(page,'rack-1','rear');
    await page.evaluate(([id,start])=>openRackAccessoryEditor('rack-1',start,id),[id,start]);
    await connect('power:0').click();
  };
  await rail('backup',6);
  await field('mode').press('u');
  await field('peer').press('w');
  await choose('number','Outlet 13',true);
  await apply.press('Enter');
  await dialog.waitFor({state:'hidden'});
  const backup=(await state(page)).connections.links.find(l=>l.target.accessory==='backup');
  assert.equal(backup.source.device,'battery');
  assert.equal(backup.source.number,13);
  await closeEditor(page);
  await rail('wall',11);
  await field('mode').press('w');
  assert.equal(await field('location').inputValue(),'Server Room');
  await capture(page,'rack-default');
  await pointer('location','Bay 2');
  assert.equal(await connect('inline').count(),0);
  await field('socket').fill('Shelf A');
  await capture(page,'wall-rail');
  const outlet=(await commit()).connections.links.find(l=>l.target.accessory==='wall');
  assert.equal(outlet.source.label,'Shelf A');
  await closeEditor(page);
  await page.evaluate(()=>{switchTab('devices');openDeviceModal('visual-device-5');});
  await page.locator('#device-form-tab-hardware').click();
  await connect('power:0').click();
  await field('mode').selectOption('wall');
  assert.equal(await trigger('location').innerText(),'Select Location');
  await cancel.click();
  await closeEditor(page);
  await page.evaluate(()=>{switchTab('devices');openDeviceModal('desk');});
  await page.locator('#dev-name').fill('Unrelated edit');
  await page.locator('#device-form-tab-hardware').click();
  await connect('power:1').click();
  await field('peer').press('w');
  await pointer('number','Outlet 10');
  const desk=await commit();
  assert.equal(desk.devices.find(d=>d.id==='desk').name,'Desk Switch');
  assert.equal(await page.locator('#dev-name').inputValue(),'Unrelated edit');
  await connect('power:2').click();
  await field('mode').press('u');
  await field('peer').press('w');
  assert.equal(await field('number').locator('option[value="13"]').count(),0);
  await choose('number','Outlet 11',true);
  await capture(page,'ups');
  await apply.press('Enter');
  await dialog.waitFor({state:'hidden'});
  const feeds=(await state(page)).connections.links.filter(l=>l.target.device==='desk');
  assert.deepEqual(feeds.map(l=>[l.target.number,l.source.device,l.source.number]),[[1,'supply',10],[2,'battery',11]]);
  await page.evaluate(()=>closeModal(true,null,true));
  await page.locator('#modal-container').waitFor({state:'hidden'});
  const after=await reload();
  assert.equal((await state(page)).devices.find(d=>d.id==='desk').name,'Desk Switch');
  for(const link of [backup,outlet,...feeds]){
    assert.deepEqual(after.links.find(item=>item.id===link.id),link);
    assert.ok(await page.evaluate(id=>topology.project({view:'Power',detail:true}).edges.some(e=>e.item?.id===id),link.id));
  }
  for(const [id,labels] of [['desk',['Outlet 10','Outlet 11']],['battery',['Backup Rail','Desk Switch']],
                           ['supply',['Rear Supply','Desk Switch']]]){
    await page.evaluate(id=>{switchTab('devices');openDeviceModal(id);},id);
    await page.locator('#device-form-tab-hardware').click();
    const text=await page.locator('.device-input-feeds').innerText();
    for(const label of labels)assert.ok(text.includes(label),text);
    if(id==='battery')await capture(page,'reciprocal');
    await closeEditor(page);
  }
  console.log('Interactive outlet, wall, occupancy and saved connection checks passed.');
}

async function preparePatchPath({context,address}){
  for(const [id,name,type,typeDetails] of [
    ['path-switch','Switch 1','Switch',{portCount:24}],
    ['path-server','Server','Server - Physical',{}],
    ['path-printer','Printer','Printer',{networkConnection:'Ethernet'}],
    ['path-scanner','Scanner','Scanner',{networkConnection:'Wi-Fi'}],
    ['path-ap','Test AP','Access Point',{portCount:2}],
    ['path-router','Test Router','Router',{portCount:12}],
    ['path-nas','Test NAS','NAS',{networkConnection:'Ethernet'}],
    ['path-pc','Workstation','Desktop',{networkConnection:'Ethernet'}],
    ['path-firewall','Firewall','Firewall',{portCount:4}],
    ['path-layer','Layer 3','Layer 3 Switch',{portCount:24}],
    ['path-usb','Corded','Printer',{printerConnectionMethod:'USB'}]
  ])await post(context,address,'/api/devices/create',{record:{id,name,type,typeDetails,location:'Office',
    status:'Active',primaryIp:'',mountType:'Unknown'}});
  const record={id:'path-panel',rackId:'rack-1',type:'patch',name:'Patch Panel',face:'front',startU:1,heightU:1,portCount:24};
  await post(context,address,'/api/inventory/record/save',{collection:'rackAccessories',id:record.id,record});
}

async function checkPatchPath({page,context,address},capture=async()=>{}){
  const dialog=page.locator('dialog[open]');
  const field=(key,scope=dialog)=>scope.locator('[data-input="'+key+'"]');
  const local=dialog.locator('[data-local]'),remote=dialog.locator('[data-peer-fields]');
  const connect=page.locator('[data-connect="network"]');
  const card=page.locator('.connection-card').filter({has:connect});
  const open=async(id,tab='networking')=>{
    await page.evaluate(id=>{switchTab('devices');openDeviceModal(id);},id);
    await page.locator('#device-form-tab-'+tab).click();
  };
  const patch=async()=>{
    await openRack(page,'rack-1','front');
    await page.evaluate(()=>openRackAccessoryEditor('rack-1',1,'path-panel'));
    await card.waitFor();
  };
  const search=async(key,match,scope=dialog)=>{
    const target=field(key,scope);
    const text=await target.locator('option').filter({hasText:match}).innerText();
    await scope.locator('[data-input="'+key+'"] + .caffoot-select-host .caffoot-search-trigger').click();
    const picker=dialog.locator('.caffoot-search-popup:visible');
    await picker.getByRole('searchbox').fill(text.split(' · ')[0]);
    await picker.getByRole('option',{name:text,exact:true}).click();
    assert.equal(await target.locator('option:checked').innerText(),text);
  };
  const save=async count=>{
    await dialog.getByRole('button',{name:'Save',exact:true}).click();
    await dialog.waitFor({state:'hidden'});
    const saved=await state(page);
    assert.equal(saved.connections.links.length,count);
    return saved;
  };
  const reload=async()=>{
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
  };
  await page.setViewportSize({width:1440,height:950});
  await open('path-switch','hardware');
  await page.locator('.equipment-face [data-endpoint="5"]').click();
  assert.equal(await field('mode').inputValue(),'equipment');
  await search('peer',/^Patch Panel/);
  await search('number',/^Port 12$/,remote);
  await capture(page,'switch-5');
  const first=await save(1);
  assert.equal(first.connections.links[0].source.number,5);
  assert.equal(first.connections.links[0].target.number,12);
  await closeEditor(page);
  await reload();
  await open('path-server','general');
  await page.locator('#dev-name').fill('Unrelated edit');
  await page.locator('#device-form-tab-networking').click();
  await connect.click();
  assert.equal(await field('label',local).isVisible(),false);
  await field('interface',local).selectOption({label:'Port 1'});
  assert.doesNotMatch(await field('peer').innerText(),/Scanner|Corded|App-VM/);
  await search('peer',/^Patch Panel/);
  await search('number',/^Port 12$/,remote);
  await capture(page,'server-1');
  const second=await save(2);
  assert.equal(second.devices.find(d=>d.id==='path-server').name,'Server');
  assert.equal(await page.locator('#dev-name').inputValue(),'Unrelated edit');
  assert.match(await card.innerText(),/Port 1 ↔ Patch Panel · Port 12/);
  await page.evaluate(()=>closeModal(true,null,true));
  await reload();
  const snapshot=await state(page);
  assert.deepEqual(snapshot.connections.links,second.connections.links);
  assert.equal(snapshot.devices.find(d=>d.id==='path-server').name,'Server');
  for(const [id,n] of [['path-switch',5],['path-server',1]]){
    await open(id);
    assert.ok((await card.innerText()).includes('Port '+n+' ↔ Patch Panel · Port 12'));
    await capture(page,id);
    await connect.click();
    assert.equal(await local.locator('option').filter({hasText:new RegExp('^Port '+n+'$')}).count(),0);
    await dialog.getByRole('button',{name:'Cancel'}).click();
    await closeEditor(page);
  }
  await patch();
  assert.match(await card.innerText(),/Port 12 ↔ Server · Port 1/);
  assert.match(await card.innerText(),/Port 12 ↔ Switch 1 · Port 5/);
  assert.equal(await card.locator('[data-art-port="12"]').getAttribute('aria-disabled'),'true');
  await capture(page,'panel-12');
  await card.locator('[data-endpoint="14"]').press('Enter');
  assert.equal(await field('number',local).inputValue(),'14');
  await search('peer',/^Printer ·/);
  await field('interface',remote).selectOption({label:'Port 1'});
  await capture(page,'panel-reverse');
  await save(3);
  await closeEditor(page);
  await reload();
  await open('path-printer');
  assert.match(await card.innerText(),/Port 1 ↔ Patch Panel · Port 14/);
  await closeEditor(page);
  for(const id of ['path-scanner','path-usb','visual-device-1']){
    await open(id);
    assert.equal(await connect.count(),0);
    await closeEditor(page);
  }
  await open('path-ap');
  await connect.click();
  await field('interface',local).selectOption({label:'Port 2'});
  await search('peer',/^Patch Panel/);
  assert.equal(await field('number',remote).locator('option[value="12"]').count(),0);
  await dialog.getByRole('button',{name:'Cancel'}).click();
  await closeEditor(page);
  const current=await state(page);
  const panel=current.rackAccessories.find(a=>a.id==='path-panel');
  const link={kind:'network',source:{accessory:panel.id,kind:'network',number:12},
    target:{device:'path-ap',kind:'network',number:2}};
  const denial=await post(context,address,'/api/inventory/connections/save',{accessoryId:panel.id,expectedRecord:panel,
    connections:{links:[link],revisions:{'path-ap':current.deviceRevisions['path-ap']}}},false);
  assert.match(JSON.stringify(denial),/available connector/);
  assert.deepEqual((await state(page)).connections,current.connections);
  await page.evaluate(()=>switchTab('topology'));
  const canvas=page.locator('.topology-canvas');
  await canvas.waitFor();
  const graph=await page.evaluate(()=>topology.project({view:'Network',detail:true}).edges.filter(e=>e.kind==='network').map(e=>e.item));
  assert.deepEqual(graph.filter(l=>l.target.accessory===panel.id&&l.target.number===12)
    .map(l=>[l.source.device,l.source.number]).sort(),[['path-server',1],['path-switch',5]]);
  for(const label of ['Port 5 ↔ Port 12','Port 1 ↔ Port 12','Switch 1','Patch Panel','Server'])assert.ok((await canvas.innerText()).includes(label),label);
  await capture(page,'topology');
  console.log('Switch, Server, patch, reverse, third-cable refusal, reopening and Topology passed.');
}

async function checkDependency({page},capture=async()=>{}){
  const dialog=page.locator('dialog[open]');
  const field=key=>dialog.locator('[data-input="'+key+'"]');
  const trigger=dialog.locator('[data-input="provider"] + .caffoot-select-host .caffoot-search-trigger');
  const open=async id=>{
    await page.evaluate(id=>{switchTab('devices');openDeviceModal(id);},id);
    await page.locator('#device-form-tab-networking').click();
  };
  const add=page.locator('[data-connect="depend"]');
  const card=page.locator('.connection-card').filter({has:add});
  const apply=dialog.getByRole('button',{name:'Save',exact:true});
  const pick=async(name,id,keyboard)=>{
    if(keyboard)await trigger.press('Enter');
    else await trigger.click();
    const popup=dialog.locator('.caffoot-search-popup:visible');
    const search=popup.getByRole('searchbox');
    await search.pressSequentially(name);
    const option=popup.getByRole('option',{name,exact:true});
    if(keyboard){
      await search.press('ArrowDown');
      assert.ok(await option.evaluate(e=>e===document.activeElement));
      await page.keyboard.press('Enter');
    }else await option.click();
    await popup.waitFor({state:'hidden'});
    assert.equal(await field('provider').inputValue(),id);
    assert.equal(await trigger.innerText(),name);
  };
  const reload=async()=>{
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    return (await state(page)).connections.dependencies;
  };
  const before=(await state(page)).connections.dependencies;
  await open('path-server');
  await add.click();
  assert.equal(await field('provider').locator('option[value="path-server"],option[value="path-pc"],option[value="path-printer"]').count(),0);
  await field('category').selectOption('Network Infrastructure');
  await apply.click();
  assert.equal(await field('provider').getAttribute('aria-invalid'),'true');
  await pick('Switch 1','path-switch',false);
  await field('notes').fill('Office uplink');
  assert.equal(await trigger.innerText(),'Switch 1');
  await capture(page,'dependency-pointer');
  await apply.click();
  await dialog.waitFor({state:'hidden'});
  const saved=(await state(page)).connections.dependencies;
  assert.equal(saved.length,before.length+1);
  assert.ok(saved.some(d=>d.device==='path-server'&&d.provider==='path-switch'&&d.category==='Network Infrastructure'&&d.notes==='Office uplink'));
  await add.click();
  await pick('Switch 1','path-switch',true);
  await field('category').selectOption('Network Infrastructure');
  await apply.click();
  assert.match(await dialog.innerText(),/already recorded/);
  await dialog.getByRole('button',{name:'Cancel'}).click();
  await add.click();
  await pick('Test Router','path-router',true);
  await dialog.getByRole('button',{name:'Cancel'}).click();
  await closeEditor(page);
  assert.deepEqual(await reload(),saved);
  await open('path-switch');
  assert.match(await card.innerText(),/Used By[\s\S]*Server · Network Infrastructure · Office uplink/);
  await capture(page,'dependency-used-by');
  await add.click();
  await pick('Server','path-server',true);
  assert.equal(await field('category').inputValue(),'');
  assert.equal(await field('notes').inputValue(),'');
  await capture(page,'dependency-keyboard');
  await apply.press('Enter');
  await dialog.waitFor({state:'hidden'});
  await closeEditor(page);
  const restored=await reload();
  assert.equal(restored.length,saved.length+1);
  assert.ok(restored.some(d=>d.device==='path-switch'&&d.provider==='path-server'&&!d.category&&!d.notes));
  await open('path-server');
  assert.match(await card.innerText(),/Depends On[\s\S]*Switch 1 · Network Infrastructure · Office uplink/);
  await capture(page,'dependency-reopened');
  await closeEditor(page);
  await page.evaluate(()=>switchTab('topology'));
  await page.locator('.topology [data-view="Dependencies"]').click();
  assert.equal(await page.locator('.topology-label.route-dependency').count(),2);
  await capture(page,'dependency-topology');
  console.log('Pointer and keyboard dependency selection, optional fields, rejection, cancellation, persistence, reciprocal cycle and Topology passed.');
}

async function preparePortLimits({context,address,python,tmp}){
  const make=(id,name,type,typeDetails,ports=[])=>post(context,address,'/api/devices/create',{
    record:{id,name,type,typeDetails,location:'Office',status:'Active',primaryIp:'',
      mountType:typeDetails.ipPhoneType==='Mobile'||type==='Tablet'?'Not Applicable':'Unknown'},
    ...(ports.length?{networking:{details:{networkInterfaces:ports.map(([name,portType])=>({
      id:'new-'+require('node:crypto').randomUUID().replaceAll('-',''),name,portType,addresses:[]
    }))},reviews:{}}}:{})
  });
  await make('limit-source','Office Switch','Switch',{portCount:12});
  await make('limit-ap','Two Ports','Access Point',{portCount:2},[['LAN','RJ45'],['Dock','USB'],['Screen','HDMI']]);
  await make('limit-radio','Radio Only','Scanner',{networkConnection:'Wi-Fi'},[['Printer','USB'],['Wireless','Wi-Fi']]);
  await make('mobile','Mobile Handset','IP Phone',{});
  await make('unspecified','Unclassified Handset','IP Phone',{});
  await make('untyped','Unconfirmed Dock','IP Phone',{},[['Dock']]);
  await make('tablet','Office Tablet','Tablet',{});
  await make('desk','Desk Phone','IP Phone',{});
  await make('wired','Wired Handset','IP Phone',{networkConnection:'Ethernet'});
  // Restore historical classifications only in the disposable inventory.
  python(`
import sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("UPDATE inventory_devices SET record_json=json_remove(record_json,'$.typeDetails.ipPhoneType') WHERE id='unspecified'")
    db.execute("UPDATE inventory_devices SET record_json=json_set(record_json,'$.typeDetails.ipPhoneType','Mobile',"
               "'$.mountType','Not Applicable') WHERE id IN ('mobile','untyped','wired')")
    db.execute("UPDATE inventory_devices SET record_json=json_set(record_json,'$.typeDetails.powerInput','Battery') "
               "WHERE id IN ('mobile','untyped')")
`,[path.join(tmp,'inventory.sqlite3')]);
}
async function checkPortLimits({page},capture=async()=>{}){
  const dialog=page.locator('dialog[open]');
  const field=(key,scope=dialog)=>scope.locator('[data-input="'+key+'"]');
  const local=dialog.locator('[data-local]'),remote=dialog.locator('[data-peer-fields]');
  const connect=page.locator('[data-connect="network"]');
  const open=async id=>{
    await page.evaluate(id=>{switchTab('devices');openDeviceModal(id);},id);
    await page.locator('#device-form-tab-networking').click();
  };
  const peer=async name=>{
    const list=field('peer');
    await list.selectOption(await list.locator('option').filter({hasText:name}).getAttribute('value'),{force:true});
  };
  const save=async()=>dialog.getByRole('button',{name:'Save',exact:true}).click();
  await page.setViewportSize({width:1440,height:950});
  await open('limit-radio');
  assert.equal(await connect.count(),0);
  await closeEditor(page);
  for(const id of ['mobile','unspecified','untyped','tablet']){
    await open(id);
    assert.equal(await connect.count(),0,id);
    if(id!=='tablet')await capture(page,id+'-networking');
    await closeEditor(page);
  }
  await open('limit-ap');
  await connect.click();
  const port=field('interface',local);
  assert.deepEqual(await port.locator('option').allTextContents(),['Select Port','Port 1','Port 2','LAN','Record A Port']);
  assert.doesNotMatch(await field('peer').innerText(),/Radio Only/);
  await port.selectOption('custom');
  const label=field('label',local);
  await label.fill('Port 3');
  await peer('Office Switch');
  await field('number',remote).selectOption('1');
  await save();
  assert.equal(await label.getAttribute('aria-invalid'),'true');
  assert.match(await dialog.innerText(),/Choose a port from 1 to 2/);
  assert.equal((await state(page)).connections.links.length,0);
  await capture(page,'outside-count');
  await label.fill('Studio LAN');
  await save();
  await dialog.waitFor({state:'hidden'});
  const first=(await state(page)).connections.links;
  assert.equal(first.length,1);
  assert.equal(first[0].source.label,'Studio LAN');
  await closeEditor(page);
  await open('limit-source');
  await connect.click();
  await field('number',local).selectOption('2');
  await peer('Two Ports');
  const other=field('interface',remote);
  assert.deepEqual(await other.locator('option').allTextContents(),['Select Port','Port 1','Port 2','LAN','Record A Port']);
  await other.selectOption('custom');
  const reference=field('label',remote);
  await reference.fill('port 003');
  await save();
  assert.equal(await reference.getAttribute('aria-invalid'),'true');
  await reference.fill('studio lan');
  await save();
  assert.match(await dialog.innerText(),/Choose an available port/);
  assert.deepEqual((await state(page)).connections.links,first);
  await other.selectOption({label:'LAN'});
  await capture(page,'wired-interface');
  await save();
  await dialog.waitFor({state:'hidden'});
  const saved=await state(page);
  const lan=saved.batch1.devices['limit-ap'].networkInterfaces.find(item=>item.name==='LAN');
  assert.equal(saved.connections.links.length,2);
  assert.ok(saved.connections.links.some(link=>link.target.interface===lan.id));
  await connect.click();
  assert.doesNotMatch(await field('peer').innerText(),/Two Ports|Radio Only/);
  await dialog.getByRole('button',{name:'Cancel'}).click();
  await closeEditor(page);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await open('limit-ap');
  assert.equal(await connect.count(),0);
  const card=page.locator('.connection-card').filter({hasText:'Network Connections'});
  assert.match(await card.innerText(),/Studio LAN ↔ Office Switch · Port 1/);
  assert.match(await card.innerText(),/LAN ↔ Office Switch · Port 2/);
  await capture(page,'both-used');
  await closeEditor(page);
  assert.deepEqual((await state(page)).connections.links,saved.connections.links);
  await open('desk');
  await connect.click();
  await port.selectOption({label:'Port 1'});
  assert.doesNotMatch(await field('peer').innerText(),/Mobile Handset|Unclassified Handset|Office Tablet|Unconfirmed Dock/);
  await peer('Wired Handset');
  await other.selectOption({label:'Port 1'});
  await capture(page,'desk-to-wired');
  await save();
  await dialog.waitFor({state:'hidden'});
  await closeEditor(page);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  const links=(await state(page)).connections.links;
  assert.equal(links.length,3);
  assert.ok(links.some(link=>link.source.device==='desk'&&link.source.number===1&&
    link.target.device==='wired'&&link.target.number===1));
  await open('wired');
  assert.match(await card.innerText(),/Port 1 ↔ Desk Phone · Port 1/);
  await capture(page,'wired-reopened');
  await closeEditor(page);
  console.log('Ordinary port limits, media, named and custom identities, both ends and reload passed.');
}

async function checkAccessoryReview(session) {
  await checkSavedAccessories(session);
  await checkRestrictedAvailability(session);
}

// Share the existing placement checks across the two timed Rack files.
run(checkAccessoryReview, {profile:'placement', prepare:prepareAccessoryReview})
  .then(() => run(checkConnectionChoices, {prepare:prepareConnectionChoices}))
  .then(() => run(async session=>{await checkPatchPath(session);await checkDependency(session);}, {prepare:preparePatchPath}))
  .then(() => run(checkPortLimits, {prepare:preparePortLimits}))
  .then(() => run(checkRackStartSelection, {profile: 'placement'}))
  .then(() => run(checkRackPendingSave, {profile: 'placement'}))
  .then(async()=>{for(const mode of ['success','precommit','failure','unknown'])await run(session=>checkShelfRemovalCompletion(session,mode),{profile:'placement'});})
  .then(() => run(checkVerticalPduDrag, {profile: 'placement'}))
  .catch(error => {console.error(error); process.exitCode = 1;});
