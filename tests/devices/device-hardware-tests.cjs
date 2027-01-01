// Exercise the same physical specifications through the editor, Details and central copies.
const assert=require('node:assert/strict');
const {run,state}=require('../fixtures/browser-session.cjs');
const {checkControlAppearance,contrastRatio}=require('../fixtures/ui-layout.cjs');

const selectedAccent={light:'rgb(173, 80, 16)',dark:'rgb(232, 129, 48)'};
const storageMethodChoices=['Fibre Channel','iSCSI','SAS','Other'];

// A field can fit inside the panel even when a full-width checkbox has pushed its caption below it.
async function checkStorageMethods(page,context,theme){
  const methods=page.locator('[data-storage-connection]');
  const options=await methods.evaluateAll(inputs=>inputs.map(input=>{
    const label=input.labels[0],caption=label?.querySelector('span');
    const box=input.getBoundingClientRect(),text=caption?.getBoundingClientRect();
    return {value:input.value,label:caption?.textContent,associated:label?.control===input,
      width:box.width,height:box.height,gap:text?.left-box.right,
      offset:Math.abs(text?.top+text?.height/2-box.top-box.height/2),
      accent:getComputedStyle(input).accentColor};
  }));
  assert.deepEqual(options.map(option=>option.value),storageMethodChoices,context);
  for(const option of options){
    const name=context+' '+option.value;
    assert.ok(option.associated&&option.label===option.value,name+' label');
    assert.deepEqual([option.width,option.height],[17,17],name+' compact checkbox');
    assert.equal(option.accent,selectedAccent[theme],name+' selected colour');
    assert.ok(option.gap>=6&&option.gap<=16&&option.offset<=3,name+' caption beside checkbox');
  }
  await methods.last().evaluate(el=>el.closest('fieldset').scrollIntoView({block:'center',behavior:'instant'}));
  await methods.nth(2).press('Tab');
  assert.ok(await methods.last().evaluate(el=>{
    const box=el.getBoundingClientRect();
    return el.matches(':focus-visible')&&parseFloat(getComputedStyle(el).outlineWidth)>0&&
      document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)===el;
  }),context+' Other reachable by keyboard');
}

async function checkStorageView(page,capture,name,focus,expectedLabels){
  for(const width of [1440,390,320])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:width===1440?950:844});
    await page.evaluate(mode=>caffootSetTheme(mode),theme);
    await focus.scrollIntoViewIfNeeded();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.ok(await focus.evaluate(el=>{
      const bounds=el.getBoundingClientRect();
      return document.documentElement.scrollWidth<=innerWidth+1&&bounds.left>=0&&bounds.right<=innerWidth+1&&
        el.closest('[role="tabpanel"]').scrollWidth<=el.closest('[role="tabpanel"]').clientWidth+1;
    }),name+' '+width+' '+theme);
    if(expectedLabels!==undefined){
      const context=name+' '+width+' '+theme;
      await checkStorageMethods(page,context,theme);
      await focus.scrollIntoViewIfNeeded();
      // Each row has four common fields. Arrays add a count basis and, for Specific Controller, a label.
      const labels=await page.locator('[data-storage-port] label > span:visible').evaluateAll(spans=>spans.map(span=>{
        const style=getComputedStyle(span);
        return [style.fontSize,style.fontWeight,style.color,span.parentElement.control?.getAttribute('data-field')];
      }));
      assert.equal(labels.length,expectedLabels,context);
      for(const [size,weight,colour,field] of labels){
        assert.ok(field,context+' label associated with its control');
        assert.deepEqual([size,weight,colour],['12px','750',theme==='dark'?'rgb(192, 205, 221)':'rgb(52, 82, 108)'],context+' '+field);
      }
    }
    await capture(page,name,focus,width,theme);
  }
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(()=>caffootSetTheme('light'));
}

async function checkHardware({page},capture=async()=>{}){
  await page.evaluate(()=>switchTab('devices'));
  const form=page.locator('#device-editor-form'),mount=form.locator('#dev-mount-type');
  const detail=name=>form.locator('#device-detail-'+name);
  const tab=name=>page.locator('#device-form-tab-'+name).click();
  const button=name=>page.getByRole('button',{name,exact:true});
  const close=()=>page.evaluate(()=>closeModal(true));
  const submit=()=>page.locator('button[form="device-editor-form"][type="submit"]').click();
  const save=async()=>{await submit();await page.locator('#modal-container').waitFor({state:'hidden'});};
  const read=async name=>(await state(page)).devices.find(device=>device.name===name);
  const add=async(type,name)=>{
    await page.evaluate(()=>openDeviceModal());
    await form.locator('#dev-name').fill(name);
    await form.locator('#dev-location').selectOption('Office');
    await form.locator('#dev-type').selectOption({value:type});
  };
  await add('Server - Physical','Training Server');
  for(const [panel,selector] of [['general','#device-hosting-enabled'],['hardware','[data-device-boot-enabled]']]){
    await tab(panel);
    const toggle=form.locator(selector);
    await toggle.check();
    for(const theme of ['dark','light']){
      await page.evaluate(mode=>caffootSetTheme(mode),theme);
      assert.deepEqual(await toggle.evaluate(el=>[el.offsetWidth,el.offsetHeight,getComputedStyle(el).accentColor]),
        [17,17,selectedAccent[theme]],selector+' '+theme);
    }
  }
  await close();
  await add('__caffoot_builtin_drive_array__','Training Array');
  await tab('hardware');
  const method=name=>form.getByRole('checkbox',{name,exact:true});
  const family=form.locator('[data-storage-method="Fibre Channel"]');
  const rows=family.locator('[data-storage-port]');
  const control=(index,key)=>rows.nth(index).locator('[data-field="'+key+'"]');
  const create=family.getByRole('button',{name:'Add Storage Port Group'});
  await method('Fibre Channel').press('Space');
  assert.equal(await rows.count(),0);
  await detail('controller-count').fill('2');
  for(const [index,label,count,speed] of [[0,'Controller 1','2','8'],[1,'Controller 2','4','16'],[2,'Controller 2','1','8']]){
    await create.press('Enter');
    assert.equal(await rows.count(),index+1);
    assert.equal(await control(index,'countAppliesTo').inputValue(),'');
    assert.ok(await control(index,'controllerLabel').isHidden());
    await control(index,'countAppliesTo').selectOption('Specific Controller');
    await control(index,'controllerLabel').fill(label);
    await control(index,'portUse').selectOption('Host');
    await control(index,'count').fill(count);
    await control(index,'ratedSpeed').fill(speed);
    if(index===1)await checkStorageView(page,capture,'array-add',control(1,'controllerLabel'),12);
  }
  await tab('general');
  await form.locator('#dev-type').selectOption('__caffoot_builtin_tape_drive__');
  await tab('hardware');
  assert.equal(await method('Fibre Channel').isChecked(),false);
  assert.equal(await rows.count(),0);
  await tab('general');
  await form.locator('#dev-type').selectOption('__caffoot_builtin_drive_array__');
  await tab('hardware');
  assert.equal(await control(2,'controllerLabel').inputValue(),'Controller 2');
  await method('Fibre Channel').press('Space');
  assert.ok(await method('Fibre Channel').isChecked());
  assert.equal(await method('Fibre Channel').getAttribute('aria-invalid'),'true');
  await control(0,'count').fill('1.5');
  await control(2,'ratedSpeed').fill('0');
  await submit();
  assert.ok(await control(0,'count').evaluate(el=>el===document.activeElement));
  await control(0,'count').fill('2');
  assert.equal(await control(2,'ratedSpeed').getAttribute('aria-invalid'),'true');
  await control(2,'ratedSpeed').fill('8');
  await method('SAS').check();
  await form.locator('[data-storage-method="SAS"] [data-storage-edit="add"]').click();
  await button('Remove Storage Port Group').last().click();
  await method('SAS').uncheck();
  await save();
  const original=await read('Training Array');
  const groups=record=>record.typeDetails.storagePortGroups['Fibre Channel'];
  assert.deepEqual(groups(original).map(row=>[row.controllerLabel,row.count,row.ratedSpeed]),
    [['Controller 1','2','8'],['Controller 2','4','16'],['Controller 2','1','8']]);
  await page.evaluate(id=>openDeviceModal(id),original.id);
  await form.waitFor();
  await tab('hardware');
  await control(2,'countAppliesTo').selectOption('Each Controller');
  assert.ok(await control(2,'controllerLabel').isHidden());
  await control(2,'ratedSpeed').fill('8.5');
  await checkStorageView(page,capture,'array-edit',control(2,'countAppliesTo'),17);
  const basis=control(0,'countAppliesTo');
  await basis.focus();
  await page.keyboard.press('Tab');
  assert.ok(await control(0,'controllerLabel').evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Shift+Tab');
  assert.ok(await basis.evaluate(el=>el===document.activeElement&&el.matches(':focus-visible')));
  await checkControlAppearance(page,{label:control(0,'controllerLabel'),add:create},'Storage Ports');
  await save();
  const edited=await read('Training Array');
  assert.deepEqual(groups(edited).slice(0,2),groups(original).slice(0,2));
  assert.ok(!Object.hasOwn(groups(edited)[2],'controllerLabel'));
  assert.equal(groups(edited)[2].ratedSpeed,'8.5');
  await page.evaluate(id=>openDeviceDetailView(id),original.id);
  await page.locator('#device-details-tab-hardware').click();
  const panel=page.locator('#device-details-panel-hardware');
  assert.match(await panel.innerText(),/8 Gb\/s.*2 ports.*Controller 1.*16 Gb\/s.*4 ports.*Controller 2.*8.5 Gb\/s.*Each Controller/s);
  await checkStorageView(page,capture,'array-details',panel.getByText(/Controller 1/).first());
  await page.locator('#device-details-tab-history').click();
  await page.locator('#device-details-panel-history summary').filter({hasText:'Saved Configuration'}).first().click();
  assert.match(await page.locator('#device-details-panel-history').innerText(),/Controller 2/);
  await close();
  await page.evaluate(id=>duplicateDevice(id),original.id);
  await form.locator('#dev-name').fill('Spare Array');
  await save();
  assert.deepEqual(groups(await read('Spare Array')),groups(edited));
  await page.evaluate(id=>openDeviceDetailView(id),original.id);
  await page.locator('summary[data-action="duplicate-device-from-details"]').click();
  await button('Multiple Devices').click();
  await page.locator('#duplicate-count-count').fill('2');
  await button('Review Devices').click();
  for(const i of [0,1])await page.locator('#duplicate-'+i+'-name').fill('Batch Array '+i);
  await button('Review Devices').click();
  await button('Create Devices').click();
  await page.locator('#modal-container').waitFor({state:'hidden'});
  for(const i of [0,1])assert.deepEqual(groups(await read('Batch Array '+i)),groups(edited));
}
// SVG port numbers use fill and the focus ring uses stroke. Measure both against the exposed surface.
async function checkUnassignedConnectors(page,quantity){
  const original=await page.evaluate(()=>caffootThemePreference());
  const face=page.locator('.equipment-face[data-key="unassigned-connectors"]');
  const first=face.locator('[data-endpoint="1"]');
  const check=async(theme,selected,focused)=>{
    const sample=await first.evaluate(port=>{
      const label=port.querySelector('text'),ring=port.querySelector('.hit');
      const frame=port.closest('.equipment-face').getBoundingClientRect();
      const inside=node=>{
        const r=node.getBoundingClientRect();
        return r.width>0&&r.height>0&&r.left>=frame.left&&r.right<=frame.right&&r.top>=frame.top&&r.bottom<=frame.bottom;
      };
      let surface=label;
      while(surface){
        const style=getComputedStyle(surface);
        if(style.opacity!=='1'||style.filter!=='none'||style.backgroundImage!=='none')throw Error('Check composite port surface');
        if(style.backgroundColor!=='rgba(0, 0, 0, 0)')break;
        surface=surface.parentElement;
      }
      const text=getComputedStyle(label),hit=getComputedStyle(ring),control=getComputedStyle(port);
      return {background:getComputedStyle(surface).backgroundColor,fill:text.fill,stroke:hit.stroke,
        strokeWidth:parseFloat(hit.strokeWidth),outline:control.outlineColor,outlineWidth:parseFloat(control.outlineWidth),
        opaque:text.fillOpacity==='1'&&hit.strokeOpacity==='1'&&hit.opacity==='1',
        visible:inside(label)&&inside(ring),focused:port.matches(':focus-visible'),selected:port.getAttribute('aria-checked')};
    });
    const details=theme+' '+JSON.stringify(sample);
    assert.ok(sample.visible&&sample.opaque,details);
    assert.equal(sample.selected,String(selected),details);
    assert.equal(sample.focused,focused,details);
    assert.ok(contrastRatio(sample.fill,sample.background)>=4.5,details);
    if(selected||focused)assert.ok(sample.strokeWidth>0&&contrastRatio(sample.stroke,sample.background)>=3,details);
    if(focused)assert.ok(sample.outlineWidth>0&&contrastRatio(sample.outline,sample.background)>=3,details);
  };
  // Exercise both compact layouts, then leave five ports for the PoE and group checks.
  for(const count of [1,2,5]){
    await quantity.fill(String(count));
    await face.locator('[data-endpoint="'+count+'"]').waitFor();
    assert.equal(await face.locator('[data-endpoint]').count(),count);
    for(const theme of ['light','dark']){
      await page.evaluate(theme=>caffootSetTheme(theme),theme);
      await quantity.focus();
      await check(theme,false,false);
      await first.press('Home');
      await check(theme,false,true);
      await page.keyboard.press('Space');
      await check(theme,true,true);
      await quantity.focus();
      await check(theme,true,false);
      await page.locator('[data-port-edit="clear"]').click();
    }
  }
  await page.evaluate(theme=>caffootSetTheme(theme),original);
}

async function checkConditionalHardware({page},capture=async()=>{}){
  const form=page.locator('#device-editor-form');
  const field=id=>form.locator('#device-detail-'+id);
  const mount=form.locator('#dev-mount-type');
  const tab=name=>page.locator('#device-form-tab-'+name).click();
  const add=async(type,name)=>{
    await page.evaluate(()=>openDeviceModal());
    await form.locator('#dev-name').fill(name);
    await form.locator('#dev-type').selectOption({value:type});
    await form.locator('#dev-location').selectOption('Office');
  };
  const submit=()=>page.locator('button[form="device-editor-form"][type="submit"]').click();
  const save=async name=>{
    await submit();
    await page.locator('#modal-container').waitFor({state:'hidden'});
    return (await state(page)).devices.find(row=>row.name===name);
  };
  const close=()=>page.evaluate(()=>closeModal(true));
  const edit=async record=>{
    await page.evaluate(id=>openDeviceModal(id),record.id);
    await form.waitFor();
    await tab('hardware');
  };
  await page.evaluate(()=>switchTab('devices'));
  await add('UPS','Office UPS');
  await tab('hardware');
  for(const port of ['serial-port','usb-port']){
    assert.equal(await field(port).inputValue(),'');
    assert.deepEqual(await field(port).locator('option').allTextContents(),['Not Recorded','Yes','No']);
  }
  await field('power-outlets').fill('2.5');
  await submit();
  assert.equal(await field('power-outlets').getAttribute('aria-invalid'),'true');
  await field('serial-port').selectOption('no');
  assert.equal(await field('power-outlets').getAttribute('aria-invalid'),'true');
  await capture(page,'ups-count',field('power-outlets'),1440,'light');
  await field('power-outlets').fill('6');
  const ups=await save('Office UPS');
  assert.equal(ups.typeDetails.serialPort,false);
  assert.equal(ups.typeDetails.usbPort,undefined);
  await edit(ups);
  assert.equal(await field('serial-port').inputValue(),'no');
  await field('usb-port').selectOption('yes');
  assert.equal((await save('Office UPS')).typeDetails.usbPort,true);
  await add('NAS','Empty NAS');
  await tab('hardware');
  assert.equal(await field('drive-count').count(),0);
  await field('drive-bay-count').fill('4');
  await field('installed-drive-count').fill('1.5');
  await submit();
  assert.equal(await field('installed-drive-count').getAttribute('aria-invalid'),'true');
  await field('installed-drive-count').fill('5');
  await submit();
  assert.match(await form.innerText(),/Installed Drives cannot exceed Drive Bays/);
  await field('installed-drive-count').fill('0');
  await capture(page,'nas-empty',field('installed-drive-count'),1440,'light');
  assert.equal((await save('Empty NAS')).typeDetails.installedDriveCount,'0');
  await add('Scanner','Office Scanner');
  await field('scanner-type').selectOption('Portable');
  assert.equal(await mount.inputValue(),'Unknown');
  await mount.selectOption('Not Applicable');
  await field('scanner-type').selectOption('Handheld');
  assert.ok(await mount.isHidden());
  await capture(page,'scanner-handheld',field('scanner-type'),1440,'light');
  await field('scanner-type').selectOption('Flatbed with Feeder');
  assert.equal(await mount.inputValue(),'Unknown');
  await tab('hardware');
  assert.equal(await field('scanner-adf').count(),0);
  await form.locator('.peripheral-methods').getByRole('button',{name:'USB',exact:true}).click();
  assert.equal(await field('scanner-connection-method').inputValue(),'USB');
  const scanner=await save('Office Scanner');
  assert.equal(scanner.typeDetails.scannerAdf,undefined);
  assert.equal(scanner.typeDetails.scannerConnectionMethod,'USB');
  await add('IP Phone','Office Phone');
  assert.equal(await field('ip-phone-type').count(),0);
  await mount.selectOption('Wall Mounted');
  await capture(page,'phone-desktop',mount,1440,'light');
  await tab('hardware');
  assert.equal(await field('power-input').locator('option[value="Battery"]').count(),0);
  await field('power-input').selectOption('PoE');
  await capture(page,'phone-power',field('power-input'),1440,'light');
  const phone=await save('Office Phone');
  assert.equal(phone.mountType,'Wall Mounted');
  assert.equal(phone.typeDetails.ipPhoneType,'Desktop');
  assert.equal(phone.typeDetails.powerInput,'PoE');
  await page.evaluate(id=>openDeviceDetailView(id),phone.id);
  await capture(page,'phone-overview',page.locator('#device-details-panel-overview'),1440,'light');
  await page.locator('#device-details-tab-hardware').click();
  await capture(page,'phone-hardware',page.getByText('PoE',{exact:true}).first(),1440,'light');
  await close();
  await add('Printer','Desk Printer');
  await tab('hardware');
  const direct=form.getByRole('button',{name:'Wi-Fi / Wi-Fi Direct',exact:true});
  await direct.click();
  assert.equal(await field('printer-connection-method').inputValue(),'Wi-Fi');
  await capture(page,'printer-direct',direct,1440,'light');
  const printer=await save('Desk Printer');
  assert.equal(printer.typeDetails.printerConnectionMethod,'Wi-Fi');
  assert.ok(!printer.primaryIp);
  await add('__caffoot_builtin_modem__','Travel Modem');
  await field('modem-type').selectOption('Cellular');
  assert.equal(await mount.inputValue(),'Unknown');
  await mount.selectOption('Not Applicable');
  await tab('hardware');
  await field('power-input').selectOption('USB');
  await save('Travel Modem');
  await add('Switch','Workshop Switch');
  await tab('hardware');
  await field('management').selectOption('Unmanaged');
  assert.equal(await field('network-card').count(),0);
  assert.equal(await field('network-connection').count(),0);
  assert.equal(await mount.inputValue(),'Unknown');
  await checkUnassignedConnectors(page,field('port-count'));
  await field('poe-support').selectOption('some');
  await field('poe-port-count').fill('3');
  await field('poe-budget').fill('32.5');
  await capture(page,'switch-output',field('poe-budget'),1440,'light');
  await form.locator('[data-network-edit="add-port-group"]').click();
  const group=form.locator('[data-network-port-group]');
  await group.locator('[data-field="portType"]').fill('RJ45');
  await group.locator('[data-field="count"]').fill('8');
  await submit();
  assert.match(await form.innerText(),/cannot exceed Number Of Ports/);
  await group.locator('[data-field="count"]').fill('4');
  await group.locator('[data-field="maxSpeed"]').fill('1 Gb/s');
  await capture(page,'switch-group',group,1440,'light');
  const saved=await save('Workshop Switch');
  assert.equal(saved.typeDetails.poeBudget,'32.5');
  await edit(saved);
  await field('poe-support').selectOption('none');
  assert.ok(await field('poe-budget').isHidden());
  assert.equal((await save('Workshop Switch')).typeDetails.poeBudget,'32.5');
  await page.evaluate(id=>openDeviceDetailView(id),saved.id);
  await page.locator('#device-details-tab-history').click();
  assert.match(await page.locator('#device-details-panel-history').innerText(),/32.5 W/);
  await close();
  const allocations=(await state(page)).ipAllocations;
  const tapeType='__caffoot_builtin_tape_drive__';
  const iscsi=form.getByRole('checkbox',{name:'iSCSI',exact:true});
  const methods=form.locator('[data-storage-connection]');
  const checkTapeMethods=async()=>{
    assert.deepEqual(await methods.evaluateAll(inputs=>inputs.map(input=>input.value)),storageMethodChoices);
    assert.equal(await form.locator('[data-storage-connection]:checked').count(),0);
  };
  await add(tapeType,'Archive Drive');
  await field('tape-drive-type').selectOption('Tape Library');
  await tab('hardware');
  await checkTapeMethods();
  await form.getByRole('checkbox',{name:'SAS',exact:true}).check();
  await form.getByRole('button',{name:'Add Storage Port Group'}).click();
  assert.equal(await form.locator('[data-field="countAppliesTo"]').count(),0);
  await form.locator('[data-storage-port] [data-field="count"]').fill('1');
  await form.locator('[data-storage-port] [data-field="ratedSpeed"]').fill('6');
  const tapeGroups=form.locator('[data-storage-port]');
  await checkStorageView(page,capture,'tape-group',tapeGroups,4);
  const tape=await save('Archive Drive');
  assert.equal(tape.typeDetails.storagePortGroups.SAS[0].count,'1');
  await edit(tape);
  await form.getByRole('button',{name:'Add Storage Port Group'}).click();
  assert.equal(await tapeGroups.count(),2);
  const connector=tapeGroups.last().locator('[data-field="connector"]');
  await checkStorageView(page,capture,'tape-edit',connector,8);
  await checkControlAppearance(page,{connector},'Tape Drive Storage Ports');
  await close();
  await edit(tape);
  await iscsi.check();
  const library=await save('Archive Drive');
  assert.deepEqual(library.typeDetails.storageConnectionMethods,['iSCSI','SAS']);
  assert.deepEqual(library.typeDetails.storagePortGroups,tape.typeDetails.storagePortGroups);
  assert.equal(library.typeDetails.tapeDriveType,'Tape Library');

  await add(tapeType,'Archive Appliance');
  await field('tape-drive-type').selectOption('Standalone Tape Drive');
  await tab('hardware');
  await checkTapeMethods();
  await form.getByRole('checkbox',{name:'Fibre Channel',exact:true}).focus();
  await page.keyboard.press('Tab');
  assert.ok(await iscsi.evaluate(el=>el===document.activeElement&&el.matches(':focus-visible')));
  await page.keyboard.press('Space');
  assert.ok(await iscsi.isChecked());
  assert.equal(await tapeGroups.count(),0);
  await checkStorageView(page,capture,'tape-iscsi',iscsi,0);
  const appliance=await save('Archive Appliance');
  assert.deepEqual(appliance.typeDetails.storageConnectionMethods,['iSCSI']);
  assert.equal(appliance.typeDetails.tapeDriveType,'Standalone Tape Drive');
  assert.ok(!Object.hasOwn(appliance.typeDetails,'storagePortGroups'));
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await edit(appliance);
  assert.ok(await iscsi.isChecked());
  const family=form.locator('[data-storage-method="iSCSI"]');
  const rows=family.locator('[data-storage-port]');
  const addGroup=family.getByRole('button',{name:'Add Storage Port Group'});
  const expected=[{portUse:'Host',connector:'RJ45',ratedSpeed:'10',count:'2'},{connector:'SFP+',count:'1'}];
  for(const group of expected){
    await addGroup.press('Enter');
    for(const [key,value] of Object.entries(group)){
      const input=rows.last().locator('[data-field="'+key+'"]');
      if(key==='portUse')await input.selectOption(value);
      else await input.fill(value);
    }
  }
  assert.equal(await family.locator('[data-field="countAppliesTo"],[data-field="controllerLabel"]').count(),0);
  await checkStorageView(page,capture,'tape-iscsi-groups',rows.last().locator('[data-field="count"]'),8);
  const populated=await save('Archive Appliance');
  assert.deepEqual(populated.typeDetails.storagePortGroups,{iSCSI:expected});
  await edit(populated);
  await rows.last().locator('[data-field="count"]').fill('3');
  const edited=await save('Archive Appliance');
  assert.deepEqual(edited.typeDetails.storagePortGroups.iSCSI,[expected[0],{...expected[1],count:'3'}]);
  assert.deepEqual(edited.previousTypeDetails.at(-1).details.storagePortGroups,{iSCSI:expected});
  await page.evaluate(id=>openDeviceDetailView(id),edited.id);
  await page.locator('#device-details-tab-hardware').click();
  assert.match(await page.locator('#device-details-panel-hardware').innerText(),/iSCSI.*RJ45.*10 Gb.s.*2 ports.*iSCSI.*SFP[+].*3 ports/s);
  await page.locator('#device-details-tab-history').click();
  await page.locator('#device-details-panel-history summary').filter({hasText:'Saved Configuration'}).first().click();
  assert.match(await page.locator('#device-details-panel-history').innerText(),/iSCSI.*SFP[+].*1 port/s);
  await close();
  await page.evaluate(id=>duplicateDevice(id),edited.id);
  await form.locator('#dev-name').fill('Spare Appliance');
  const copy=await save('Spare Appliance');
  assert.deepEqual(copy.typeDetails,edited.typeDetails);
  const final=await state(page);
  assert.deepEqual(final.ipAllocations,allocations);
  for(const device of [library,edited,copy]){
    assert.ok(!device.primaryIp);
    assert.ok(!final.batch1.devices[device.id]);
  }
}
async function checkHostAndPlacement({page,context,address},capture=async()=>{}){
  const session=await (await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const guests=['Server - Virtual','Desktop','Router','Firewall','NAS','Wireless LAN Controller'];
  for(const [index,type] of guests.entries()){
    const record={id:'guest-'+index,name:'Guest '+index,type,isVirtual:true,virtualHostId:'visual-device-0',
      location:'Server Room',status:'Powered Off',mountType:'Not Applicable',primaryIp:'',typeDetails:{}};
    const response=await context.request.post(address+'/api/devices/create',{headers,data:{record}});
    assert.equal(response.status(),200,await response.text());
  }
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>switchTab('devices'));
  for(const [index,type] of guests.entries()){
    await page.evaluate(id=>openDeviceDetailView(id),'guest-'+index);
    const link=page.getByRole('button',{name:'View Host',exact:true});
    assert.equal(await link.getAttribute('data-id'),'visual-device-0',type);
    if(type==='Router')await capture(page,'router-host',link,1440,'light');
    await link.click();
    assert.match(await page.locator('#device-details-panel-overview').innerText(),/Hypervisor-01/);
    await page.evaluate(()=>closeModal(true));
  }
  await page.evaluate(()=>openDeviceModal('visual-device-0'));
  const mount=page.locator('#dev-mount-type');
  await mount.waitFor();
  for(const release of [false,true]){
    const dialog=page.waitForEvent('dialog').then(async prompt=>{
      assert.match(prompt.message(),/Release the rack or shelf/);
      await (release?prompt.accept():prompt.dismiss());
    });
    await mount.selectOption('Unknown');
    await dialog;
    assert.equal(await mount.inputValue(),release?'Unknown':'Rack Mounted');
    assert.equal((await state(page)).devices.find(row=>row.id==='visual-device-0').rackId,'rack-0');
  }
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  await page.locator('#modal-container').waitFor({state:'hidden'});
  const host=(await state(page)).devices.find(row=>row.id==='visual-device-0');
  assert.equal(host.mountType,'Unknown');
  assert.ok(!host.rackId);
}
// Start with a recorded shelf and an explicit feeder answer in the disposable placement inventory.
function prepareShelfScanner({python,tmp}){
  python(`import sqlite3,sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("UPDATE inventory_devices SET record_json=json_set(record_json,'$.type','Scanner',"
               "'$.name','Shelf Scanner','$.typeDetails',json_object('scannerType','Flatbed','scannerAdf','no')) WHERE id='shelf'")
    db.execute("UPDATE organisation_features SET enabled=0 WHERE feature='racks'")`,[tmp+'/inventory.sqlite3']);
}
async function checkShelfScanner({page,python,tmp},capture=async()=>{}){
  const scanner=async()=>(await state(page)).devices.find(row=>row.id==='shelf');
  const type=page.locator('#device-detail-scanner-type');
  const open=async()=>{
    await page.evaluate(()=>{switchTab('devices');openDeviceModal('shelf');});
    await type.waitFor();
  };
  await open();
  await type.selectOption('Handheld');
  assert.equal(await type.inputValue(),'Flatbed');
  assert.match(await page.locator('#device-editor-field-error').innerText(),/Rack editing access/);
  await capture(page,'scanner-shelf',type,1440,'light');
  await page.evaluate(()=>closeModal(true));
  python(`import sqlite3,sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("UPDATE organisation_features SET enabled=1 WHERE feature='racks'")`,[tmp+'/inventory.sqlite3']);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await open();
  for(const approve of [false,true]){
    page.once('dialog',dialog=>approve?dialog.accept():dialog.dismiss());
    await type.selectOption('Handheld');
    assert.equal(await type.inputValue(),approve?'Handheld':'Flatbed');
    assert.equal((await scanner()).rackShelfAccessoryId,'shelf-a');
  }
  await page.locator('button[form="device-editor-form"][type=submit]').click();
  await page.locator('#modal-container').waitFor({state:'hidden'});
  const saved=await scanner();
  assert.ok(!saved.rackId&&!saved.rackShelfAccessoryId);
  assert.equal(saved.mountType,'Not Applicable');
  assert.equal(saved.typeDetails.scannerAdf,'no');
  assert.equal(saved.previousTypeDetails.at(-1).details.scannerType,'Flatbed');
}
module.exports={checkHardware,checkConditionalHardware,checkHostAndPlacement,checkShelfScanner,prepareShelfScanner};
if(require.main===module)run(checkHardware).then(()=>run(checkConditionalHardware)).then(()=>run(checkHostAndPlacement))
  .then(()=>run(checkShelfScanner,{profile:'placement',prepare:prepareShelfScanner}));
