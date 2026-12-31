// Use the real Dashboard pickers, the application renderer and the disposable HTTPS inventory.
const assert = require('node:assert/strict');
const {run,state} = require('../fixtures/browser-session.cjs');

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
    assert.deepEqual((await state(page)).devices.find(d=>d.id===row.id),row);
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
  await tab('general');
  await select('type','Printer');
  await tab('hardware');
  assert.ok(await page.locator('.device-network-pair summary').isVisible());
  await page.locator('.named-interfaces summary').click();
  await page.locator('[data-network-edit=add-interface]:visible').click();
  assert.ok(await page.locator('#device-interface-hardware [data-field=name]').evaluate(e=>e===document.activeElement));
  await page.evaluate(()=>closeModal(true,null,true));
  await page.locator('#device-editor-form').waitFor({state:'hidden'});

  await add();
  await model('Layer 3 Switch','HPE','FlexNetwork 5140 HI R9L61A');
  await tab('hardware');
  const jack=page.locator('[data-management-port]');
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
  await prompt.locator('[data-prompt-edit=apply]').click();
  assert.ok(!(await state(page)).connections.links.some(l=>l.source.socket));
  await tab('general');
  await select('mount-type','On A Desk');
  const saved=await save('Fictional core');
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
  await reopen(saved,front);
  await jack.click();
  assert.equal(await page.evaluate(()=>document.activeElement.innerText),'Disconnect');
  console.log('Dashboard, model changes, peripherals, dedicated jack and saved projections passed.');
}
if(require.main===module)run(checkDeviceModels).catch(error=>{console.error(error);process.exitCode=1;});
