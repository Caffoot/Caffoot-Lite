// Use the real Dashboard pickers, the application renderer and the disposable HTTPS inventory.
const assert = require('node:assert/strict');
const {run,state,resumeInterfaces} = require('../fixtures/browser-session.cjs');

async function choose(page,id,label,expected=label) {
  const field=page.locator('#dev-'+id);
  const trigger=field.locator('..').locator('.caffoot-search-trigger');
  if(await trigger.count()){
    await trigger.click();
    const popup=page.locator('.caffoot-search-popup:visible');
    await popup.locator('input[type="search"]').fill(label);
    await popup.getByRole('option',{name:label,exact:true}).click();
  }else await field.selectOption({label});
  assert.equal(await field.locator('option:checked').textContent(),expected);
}

async function checkDeviceModels({page,context,address}){
  const tab=key=>page.locator('#device-form-tab-'+key).click();
  const select=(id,label)=>choose(page,id,label);
  const value=id=>page.locator('#dev-'+id).inputValue();
  const add=async()=>{
    await page.locator('button.nav-item[data-action="tab-devices"]').click();
    await page.getByRole('heading',{name:'Devices Dashboard',exact:true}).waitFor();
    await page.locator('button[data-action="open-device-modal"]:visible').click();
    await page.locator('#device-editor-form').waitFor();
    assert.equal(await value('type'),'');
  };
  const model=async(type,maker,sku)=>{
    await select('category','Networking');
    assert.ok(await page.locator('#dev-type option[value=NAS]').evaluate(o=>o.hidden));
    await select('type',type);
    await select('manufacturer-select',maker);
    await select('model-select',sku);
  };
  const banks=page.locator('.device-port-banks:visible');
  const ubiquiti=/24 × RJ45 · 1 Gb\/s.*2 × SFP · 1 Gb\/s.*Physical order unverified/;
  const front=/24 × RJ45 · 1 Gb\/s.*4 × SFP\+ · 10 Gb\/s.*Physical order unverified/;
  const checkBanks=async expected=>{
    assert.match(await banks.innerText(),expected);
    assert.equal(await page.locator('.device-port-mapping:visible').count(),0);
    assert.ok(await banks.evaluate(line=>{
      const box=line.getBoundingClientRect();
      const area=line.closest('.device-numbered-ports');
      const actions=area.querySelector('.device-port-actions').getBoundingClientRect();
      return Math.abs(box.width-area.clientWidth)<=1&&box.bottom<=actions.top&&
        box.height<=parseFloat(getComputedStyle(line).lineHeight)+21;
    }),'Bank totals occupy one full row above the actions at desktop width');
  };
  const reopen=async(row,expected)=>{
    await page.evaluate(id=>openDeviceDetailView(id),row.id);
    await page.locator('#device-details-tab-hardware').click();
    assert.match(await banks.innerText(),expected);
    assert.doesNotMatch(await page.locator('#device-details-panel-hardware').innerText(),/Type Not Recorded/);
    await page.locator('[data-action=edit-device-from-details]:visible').first().click();
    await tab('hardware');
    await checkBanks(expected);
  };
  const save=async name=>{
    await page.locator('#dev-name').fill(name);
    await page.locator('#dev-location').selectOption('Office');
    await page.getByRole('button',{name:'Save Device',exact:true}).click();
    await page.locator('#device-editor-form').waitFor({state:'hidden'});
    await page.reload();
    await page.locator('#app[aria-busy=false]').waitFor();
    const snapshot=await state(page);
    const saved=snapshot.devices.find(d=>d.name===name);
    assert.ok(saved);
    return saved;
  };
  for(const sku of ['US-24','US-24-500W']){
    await add();
    await model('Switch','Ubiquiti',sku);
    const poe=sku==='US-24-500W';
    assert.equal(await value('mount-type'),poe?'Rack Mounted':'Unknown');
    assert.equal(await value('rack-height'),poe?'1':'');
    if(!poe)await select('mount-type','Rack Mounted');
    assert.equal(await value('rack-height'),'1');
    for(const id of ['rack-id','rack-face','rack-u','location'])assert.equal(await value(id),'',id);
    await tab('hardware');
    for(const [key,expected] of Object.entries({'port-count':'26',management:'Managed','poe-support':poe?'some':'none',
      'poe-port-count':poe?'24':'','poe-budget':''})){
      assert.equal(await page.locator('#device-detail-'+key).inputValue(),expected,key);
    }
    // The Hardware fields are ready before the next frame makes the ports interactive.
    await page.locator('.equipment-face [data-endpoint="1"]').waitFor();
    assert.equal(await page.locator('.equipment-face [data-endpoint]').count(),26);
    assert.equal(await page.locator('[data-management-port],#device-editor-form .device-model-specifications').count(),0);
    await checkBanks(ubiquiti);
    await tab('general');
    await select('mount-type','On A Desk');
    const row=await save('Fictional '+sku);
    assert.equal(row.model,sku);
    assert.equal(row.typeDetails.poeSupport,poe?'some':'none');
    assert.equal(Number(row.typeDetails.portCount),26);
    await reopen(row,ubiquiti);
    await page.locator('.equipment-face [data-endpoint="1"]').click();
    await page.locator('dialog[open] [data-choice="portType"]').filter({hasText:'QSFP'}).click();
    await page.locator('dialog[open] [data-prompt-edit=apply]').click();
    await page.locator('.device-port-mapping:visible').waitFor();
    assert.equal(await banks.count(),0);
    assert.match(await page.locator('.device-port-mapping:visible').innerText(),/QSFP/);
    await page.evaluate(()=>closeModal(true,null,true));
    await page.locator('#device-editor-form').waitFor({state:'hidden'});
    const closed=await state(page);
    assert.deepEqual(closed.devices.find(d=>d.id===row.id),row);
    assert.equal(closed.batch1.devices[row.id].portInventory.network.overrides['1'].portType,'QSFP');
  }

  await add();
  await model('Switch','Ubiquiti','US-24-500W');
  page.once('dialog',d=>d.dismiss());
  await choose(page,'category','Storage','Networking');
  assert.equal(await value('model'),'US-24-500W');
  page.on('dialog',d=>d.accept());
  for(const type of ['NAS','Switch','NAS']){
    await select('category',type==='NAS'?'Storage':'Networking');
    await select('type',type);
    assert.equal(await value('manufacturer-select'),'Ubiquiti');
    assert.equal(await value('model-select'),type==='NAS'?'':'US-24-500W');
  }
  const nas=await save('Fictional storage');
  assert.equal(nas.model||'','');
  assert.ok(!nas.typeDetails.portCount);
  await add();
  await select('type','NAS');
  await select('manufacturer-select','Ubiquiti');
  assert.equal(await page.locator('#dev-model-select option[value="US-24-500W"]').count(),0);
  await select('model-select','Other / Custom Model');
  await page.locator('#dev-model-custom').fill('Local model');
  await select('type','Switch');
  assert.equal(await value('model'),'Local model');
  await page.evaluate(()=>closeModal(true,null,true));
  await page.locator('#device-editor-form').waitFor({state:'hidden'});

  await add();
  await select('type','Scanner');
  await select('manufacturer-select','Zebra');
  await select('model-select','DS2208');
  await tab('hardware');
  assert.equal(await page.locator('.device-network-pair:visible,.named-interfaces:visible').count(),0);
  assert.ok(await page.locator('.peripheral-methods [data-network-method]').isHidden());
  assert.ok(await page.locator('.peripheral-methods').getByRole('button',{name:'USB'}).isVisible());
  await tab('general');
  await select('type','Printer');
  await tab('hardware');
  assert.equal(await page.locator('.device-network-pair').count(),0);
  assert.ok(await page.locator('.peripheral-methods [data-network-method]').isVisible());
  assert.ok(await page.locator('.peripheral-methods').getByRole('button',{name:'Ethernet'}).isVisible());
  assert.equal(await page.locator('.named-interfaces,[data-network-edit=add-interface]').count(),0);
  assert.ok(await page.locator('#device-interface-hardware').isHidden());
  await page.evaluate(()=>closeModal(true,null,true));
  await page.locator('#device-editor-form').waitFor({state:'hidden'});

  await add();
  await model('Layer 3 Switch','HPE','FlexNetwork 5140 HI R9L61A');
  await tab('hardware');
  const jack=page.locator('[data-management-port]');
  assert.equal(await jack.count(),0);
  assert.equal(await page.locator('[data-connect="network"]').count(),0);
  assert.match(await page.locator('.connection-card').allInnerTexts().then(lines=>lines.join(' ')),/Save the Device/);
  await tab('general');
  await select('mount-type','On A Desk');
  const saved=await save('Fictional core');
  await reopen(saved,front);
  // The front jack moves into the rack artwork. This placement change must stay local.
  await tab('general');
  await select('mount-type','Rack Mounted');
  await tab('hardware');
  await page.locator('.equipment-face [data-management-port]').waitFor();
  assert.equal(await page.locator('.equipment-face [data-endpoint]').count(),28);
  await checkBanks(front);
  await jack.press('Enter');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>document.activeElement.matches('[data-management-port]'));
  await jack.click();
  const prompt=page.locator('dialog[open]');
  assert.equal(await prompt.locator('[data-local] [data-input=number]').inputValue(),'management');
  const peer=(await state(page)).devices.find(d=>d.name==='Fictional US-24');
  const peerField=prompt.locator('[data-input=peer]');
  await peerField.selectOption(await peerField.locator('option').filter({hasText:'Fictional US-24 ·'}).first().getAttribute('value'));
  const remotePort=prompt.locator('[data-peer] [data-input=number]');
  const portLabel=await remotePort.locator('option[value="26"]').innerText();
  await prompt.locator('[data-peer] [data-input=number] + .caffoot-select-host .caffoot-search-trigger').click();
  await prompt.getByRole('searchbox').fill(portLabel);
  await prompt.getByRole('listbox').getByRole('option',{name:portLabel,exact:true}).click();
  assert.equal(await remotePort.inputValue(),'26');
  assert.equal(await prompt.locator('[data-input=poe],[data-tag-options]').count(),0);
  assert.ok(!(await state(page)).connections.links.some(l=>l.source.socket));
  await prompt.getByRole('button',{name:'Save',exact:true}).click();
  await prompt.waitFor({state:'hidden'});
  const cable=(await state(page)).connections.links.find(l=>l.source.device===saved.id);
  assert.deepEqual(cable.source,{device:saved.id,kind:'network',socket:'management'});
  assert.equal(cable.target.device,peer.id);
  assert.equal(cable.target.number,26);
  assert.equal((await context.request.get(address+'/api/inventory/state')).status(),409);
  const views=await page.evaluate(()=>['Overall','Network','Power'].map(view=>{
    const graph=topology.project({view,detail:true});
    return [graph.edges.filter(e=>e.item?.source?.socket).length,
      graph.list.rows.filter(row=>row[1]==='VLAN Membership'&&row[2].includes('Management · Front')).length];
  }));
  assert.deepEqual(views,[[1,0],[1,0],[0,0]]);
  assert.deepEqual((await state(page)).devices.find(d=>d.id===saved.id),saved);
  await page.evaluate(()=>closeModal(true,null,true));
  await page.locator('#device-editor-form').waitFor({state:'hidden'});
  await page.reload();
  await page.locator('#app[aria-busy=false]').waitFor();
  assert.ok((await state(page)).connections.links.some(l=>l.id===cable.id));
  await reopen(saved,front);
  await jack.click();
  assert.equal(await page.evaluate(()=>document.activeElement.innerText),'Disconnect');
  console.log('Dashboard, model changes, peripherals, dedicated jack and saved projections passed.');
}
function preparePeripheralHistory({python,tmp}){
  // Only the disposable inventory contains these older, unlisted methods.
  python(`import sqlite3,sys,json
with sqlite3.connect(sys.argv[1]) as db:
    for i,kind in enumerate(('Printer','Scanner')):
        key=kind.lower()
        details=dict(networkCard='Recorded module',networkConnection='Local bridge')
        details[key+'ConnectionMethod']='Parallel'
        record=dict(id=key,name='Earlier '+kind,type=kind,status='Active',location='Office',
                    mountType='Unknown',primaryIp='',typeDetails=details)
        db.execute('INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES(?,?,?,?)',
                   (key,record['name'],json.dumps(record),2000+i))`,[tmp+'/inventory.sqlite3']);
}

async function checkPeripheralMethods({page},capture=async()=>{}){
  const form=page.locator('#device-editor-form');
  const methods=form.locator('.peripheral-methods');
  const tab=name=>page.locator('#device-form-tab-'+name).click();
  const choice=name=>methods.getByRole('button',{name,exact:true});
  const open=async id=>{
    await page.evaluate(id=>{switchTab('devices');openDeviceModal(id);},id);
    await form.waitFor();
  };
  const save=async name=>{
    await page.locator('button[form="device-editor-form"][type="submit"]').click();
    await form.waitFor({state:'hidden'});
    return (await state(page)).devices.find(row=>row.name===name);
  };
  const close=()=>page.evaluate(()=>closeModal(true,null,true));
  for(const type of ['Printer','Scanner']){
    const name='Workshop '+type,key=type.toLowerCase()+'ConnectionMethod';
    await open(null);
    await form.locator('#dev-name').fill(name);
    await form.locator('#dev-type').selectOption(type);
    await form.locator('#dev-location').selectOption('Office');
    await tab('hardware');
    assert.equal(await methods.locator('legend').innerText(),type);
    assert.deepEqual(await methods.locator('[role="group"] > span').allTextContents(),['Connection Method','Network']);
    assert.equal(await form.locator('.device-network-pair,[data-device-detail-field=networkCard]').count(),0);
    assert.match(await methods.innerText(),/Not Recorded/);
    assert.equal(await methods.getByRole('group').count(),2);
    await choice('USB').press('Space');
    await choice('Ethernet').click();
    assert.equal(await methods.locator('[aria-pressed=true]').count(),2);
    await capture(page,type+'-combined');
    await choice('Bluetooth').click();
    assert.equal(await choice('USB').getAttribute('aria-pressed'),'false');
    assert.equal(await choice('Ethernet').getAttribute('aria-pressed'),'true');
    await choice('Bluetooth').click();
    await choice('Ethernet').click();
    assert.match(await methods.innerText(),/Not Recorded/);
    await choice('USB').click();
    await choice('Ethernet').click();
    const record=await save(name);
    assert.equal(record.typeDetails[key],'USB');
    assert.equal(record.typeDetails.networkConnection,'Ethernet');
    assert.ok(!record.primaryIp&&!record.typeDetails.networkCard);
    await page.reload();
    await page.locator('#app[aria-busy=false]').waitFor();
    await open(record.id);
    await tab('hardware');
    assert.equal(await choice('USB').getAttribute('aria-pressed'),'true');
    assert.equal(await choice('Ethernet').getAttribute('aria-pressed'),'true');
    await choice('Wi-Fi / Wi-Fi Direct').click();
    await choice('Wi-Fi (Network)').click();
    await capture(page,type+'-edited');
    const edited=await save(name);
    assert.equal(edited.typeDetails[key],'Wi-Fi');
    assert.equal(edited.typeDetails.networkConnection,'Wi-Fi');
    await page.evaluate(id=>duplicateDevice(id),record.id);
    assert.equal(await form.locator('#dev-name').inputValue(),'');
    assert.equal(await form.locator('#dev-ip').inputValue(),'');
    await form.locator('#dev-name').fill(name+' copy');
    await tab('hardware');
    assert.equal(await methods.locator('[aria-pressed=true]').count(),2);
    await capture(page,type+'-duplicate');
    await choice('Wi-Fi / Wi-Fi Direct').click();
    await choice('Fibre').click();
    const copy=await save(name+' copy');
    assert.ok(!copy.typeDetails[key]);
    assert.equal(copy.typeDetails.networkConnection,'Fibre');
    assert.equal((await state(page)).devices.find(d=>d.id===record.id).typeDetails[key],'Wi-Fi');
    await open(type.toLowerCase());
    await tab('hardware');
    assert.match(await methods.innerText(),/Parallel/);
    assert.match(await methods.innerText(),/Local bridge/);
    await capture(page,type+'-history');
    await tab('general');
    await form.locator('#dev-name').fill('Updated '+type);
    const older=await save('Updated '+type);
    assert.equal(older.typeDetails.networkCard,'Recorded module');
    assert.equal(older.typeDetails[key],'Parallel');
    assert.equal(older.typeDetails.networkConnection,'Local bridge');
    await page.evaluate(id=>openDeviceDetailView(id),older.id);
    await page.locator('#device-details-tab-hardware').click();
    assert.match(await page.locator('#device-details-panel-hardware').innerText(),/Recorded module/);
    await close();
    await open(older.id);
    await tab('hardware');
    await methods.locator('[data-recorded-method]').first().click();
    await choice('USB').click();
    const corrected=await save('Updated '+type);
    assert.equal(corrected.typeDetails[key],'USB');
    assert.equal(corrected.typeDetails.networkConnection,'Local bridge');
    assert.equal(corrected.typeDetails.networkCard,'Recorded module');
  }
  await open(null);
  await form.locator('#dev-name').fill('Studio Access Point');
  await form.locator('#dev-type').selectOption('Access Point');
  await form.locator('#dev-location').selectOption('Office');
  await tab('hardware');
  assert.equal(await form.locator('.named-interfaces:visible').count(),0);
  const interfaces=form.locator('#device-interface-hardware');
  const add=interfaces.getByRole('button',{name:'Add Network Interface',exact:true});
  assert.equal(await add.count(),0);
  assert.ok(await interfaces.isHidden());
  await capture(page,'access-point');
  await resumeInterfaces(page,['Existing']);
  await tab('hardware');
  const input=interfaces.locator('[data-field=name]');
  await input.focus();
  assert.ok(await input.evaluate(e=>e===document.activeElement));
  await input.fill('Management');
  const mac=interfaces.locator('[data-field=mac]');
  await mac.fill('incorrect');
  await form.evaluate(f=>f.requestSubmit());
  await interfaces.locator('[aria-invalid=true]').waitFor();
  assert.equal(await input.inputValue(),'Management');
  await mac.fill('00:11:22:33:44:55');
  await capture(page,'pending-interface');
  const ap=await save('Studio Access Point');
  await open(ap.id);
  await tab('hardware');
  assert.equal(await input.inputValue(),'Management');
  await capture(page,'saved-interface');
  await close();
  await open(null);
  await form.locator('#dev-type').selectOption('Desktop');
  await choose(page,'manufacturer-select','Dell');
  for(const [model,expandable] of [['OptiPlex Micro 7010',false],['OptiPlex Tower 7010',true]]){
    await choose(page,'model-select',model);
    await tab('hardware');
    assert.equal(await form.locator('#device-detail-network-card').isVisible(),expandable);
    assert.equal(await form.locator('[data-network-edit="add-interface"]').count(),Number(expandable));
    assert.ok(await form.locator('#device-detail-network-connection').isVisible());
    await tab('general');
  }
  await close();
  console.log('Printer, Scanner, historical methods, duplicate isolation and Access Point passed.');
}

if(require.main===module)run(checkDeviceModels)
  .then(()=>run(checkPeripheralMethods,{prepare:preparePeripheralHistory}))
  .catch(error=>{console.error(error);process.exitCode=1;});
