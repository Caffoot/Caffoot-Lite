// Check the real Device editor, browser controls and central saves without historical captures.
const assert = require('node:assert/strict');
const path = require('node:path');
const {run, state, persisted, checkResponsiveTabStrip} = require('../fixtures/browser-session.cjs');
const {layoutSuite} = require('../fixtures/ui-layout.cjs');

// Exercise the shipped data through the same selectors as the editor.
async function checkDeviceSuggestions(page) {
  const result=await page.evaluate(()=>{
    const hardware=Object.entries(builtInHardwareSuggestions).flatMap(([type,makers])=>
      Object.entries(makers).flatMap(([maker,names])=>names.map(model=>[type,maker,model])));
    const versions=Object.keys(PLATFORM_VERSION_OPTIONS_BY_NAME);
    const routes=[...Object.entries(physicalPlatforms).map(([type,names])=>[type,names,false]),
      ...Object.entries(guestPlatforms).map(([type,names])=>[type,names,true]),
      ['Server - Physical',DEVICE_EDITOR_HYPERVISOR_PRODUCTS,false,true]];
    const choices=(type,platform,virtual=false,details={})=>getDeviceSoftwareSuggestions(type,
      {softwarePlatform:platform,...details},virtual).map(item=>item.label);
    const qualified={Windows:'11',macOS:'12 Monterey',Debian:'13','Windows Server':'2022','Ubuntu Server':'24.04 LTS'};
    const pairs=routes.flatMap(([type,names,virtual,host])=>names.flatMap(platform=>choices(type,platform,virtual,
      {softwareVersion:qualified[platform],serverService_Hypervisor:!!host,printerType:'Multifunction',catalogSoftware_docker_engine:true})));
    const tape='__caffoot_builtin_tape_drive__';
    const platforms=(type,values={},virtual=false)=>getPlatformOptionsForDeviceType(type,values,virtual);
    const server=(platform,version,virtual=false)=>choices(virtual?'Server - Virtual':'Server - Physical',platform,virtual,
      {softwareVersion:version,catalogSoftware_docker_engine:true});
    return {
      totals:[new Set(Object.values(builtInHardwareSuggestions).flatMap(Object.keys)).size,
        Object.values(builtInHardwareSuggestions).flatMap(Object.keys).length,
        new Set(hardware.map(row=>JSON.stringify(row.slice(1)))).size,new Set(hardware.map(row=>JSON.stringify(row))).size,
        routes.length,new Set(routes.flatMap(row=>row[1])).size,versions.length,versions.flatMap(getPlatformVersionOptions).length,
        softwareByKey.size,new Set(pairs).size,pairs.length],
      vyos:getPlatformVersionOptions('VyOS'),
      tape:[platforms(tape),platforms(tape,{tapeDriveType:'Tape Library'}),platforms(tape,{tapeDriveType:'Standalone Tape Drive'})],
      required:[platforms('Print Server').includes('FortiOS'),platforms('__caffoot_builtin_print_server__').includes('Print Server Firmware'),
        platforms('Tablet').includes('iPadOS'),platforms('Tablet').includes('Android'),
        getPlatformVersionOptions('Ubuntu Server').every(v=>v.endsWith(' LTS')),getPlatformVersionOptions('Ubuntu').includes('26.10'),
        choices('Firewall','OPNsense Community').includes('Tailscale'),choices('Firewall','OPNsense Business').includes('Caddy'),
        choices('NAS','QNAP QTS').includes('Tailscale'),server('Debian','13').includes('Proxmox Backup Server'),
        server('Debian','13').includes('Frigate'),server('Debian','13').includes('UniFi OS Server'),
        server('Debian','12',true).includes('Headscale'),choices('Desktop','Windows',false,{softwareVersion:'11'}).includes('Malwarebytes'),
        server('SUSE Linux Enterprise Server','15').includes('Microsoft SQL Server 2022')],
      forbidden:[platforms('NAS',{},true).includes('Synology DSM'),platforms('UPS').includes('PDU Firmware'),
        platforms('Tablet').includes('macOS'),getPlatformVersionOptions('QNAP QuTS hero').includes('h5.3'),
        choices('Firewall','OPNsense Business').includes('Tailscale'),choices('NAS','QNAP QuTS hero').includes('Tailscale'),
        choices('Router','UniFi OS',true).includes('UniFi Protect'),choices('IP Camera','UniFi OS').includes('UniFi Protect'),
        choices('Desktop','Debian').includes('Caddy'),server('Debian','12').includes('UniFi OS Server'),
        server('Debian','13',true).includes('Frigate'),server('Debian','11').includes('Headscale'),
        choices('Server - Physical','Debian').includes('Scrypted'),server('Proxmox Backup Server','4.2').includes('Proxmox Backup Server'),
        server('SUSE Linux Enterprise Server','15').includes('Microsoft SQL Server 2025'),
        choices('Desktop','Windows',false,{softwareVersion:'10 S mode'}).includes('Malwarebytes'),
        choices('Server - Physical','Windows Server',false,{serverService_Hypervisor:true,hypervisorProduct:'Microsoft Hyper-V'}).length>0]
    };
  });
  assert.deepEqual(result.totals,[55,126,2151,2161,37,90,43,447,214,171,2639]);
  assert.deepEqual(result.vyos,['1.5','1.4','1.3','1.2']);
  assert.deepEqual(result.tape,[[],['Tape Library Firmware'],['Tape Drive Firmware']]);
  assert.ok(result.required.every(Boolean),JSON.stringify(result.required));
  assert.ok(!result.forbidden.some(Boolean),JSON.stringify(result.forbidden));

  const local=await page.evaluate(()=>{
    const previous=appState;
    try{
      const software={key:'customSoftware_local',label:'Pi hole',deviceTypes:['Printer']};
      const service={key:'customServerFunction_mail',label:'Mail Server',archived:true};
      appState={...previous,installedSoftware:[software],serverFunctions:[service],
        hardwareCatalogue:[{id:'local',type:'Switch',manufacturer:'MikroTik',model:''},
          {id:'localCisco',type:'IP Phone',manufacturer:'Cisco',model:''},
          {id:'customRouter',type:'Router',manufacturer:'DrayTek',model:'Training Router'}],
        hardwareSeedPreferences:{'maker:dell':{label:'Acer'},'model:["Laptop","Dell","Latitude 5450"]':{label:'Latitude 5440'}}};
      const hardware=getVisibleBuiltInHardwareSuggestions();
      return [getDeviceSoftwareSuggestions('Printer',{}).some(item=>item.key===software.key),
        !getAvailableSoftwareCatalogueEntries().some(item=>item.key==='catalogSoftware_pi_hole'),
        !getAvailableServerServiceFieldKeys().includes('serverService_Mail'),
        !catalogueNameInUse(service.label,service.key,'server service'),catalogueNameInUse('Pi-hole','','software'),
        hardware.Switch.MikroTik.includes('RB260GS'),!hardware.Router.MikroTik,
        !hardwareManufacturerSeed('MikroTik').builtIn,hardware.Router.DrayTek?.length>0,
        hardware['IP Phone'].Cisco.includes('7811'),!hardwareManufacturerSeed('Cisco').seedTypes.includes('IP Phone'),
        hardware.Laptop.Acer.includes('TravelMate P2 14'),
        reservedHardwareChoice('Laptop','Acer','Latitude 5450'),reservedHardwareChoice('Laptop','Dell','Latitude 5440'),
        hardware.Laptop.Acer.filter(name=>name==='Latitude 5440').length===1];
    }finally{appState=previous;}
  });
  assert.ok(local.every(Boolean),JSON.stringify(local));
}

async function checkSoftwareAlignment(page) {
  await page.locator('#device-form-tab-software').click();
  const picker=page.locator('[data-review-picker="software"]');
  const search=picker.locator('[data-review-search="software"]');
  const add=picker.getByRole('button',{name:'+ Add Software',exact:true});
  assert.ok(await add.isVisible());
  if(!await picker.locator('[data-review-choice-list] input').count()){
    assert.ok(await search.isHidden());
    return;
  }
  assert.ok(await search.isVisible());
  const [input,button]=await Promise.all([search.boundingBox(),add.boundingBox()]);
  assert.ok(Math.abs(input.y-button.y)<=1,'Search and Add Software must align');
  assert.ok(Math.abs(input.height-button.height)<=1,'Search and Add Software must have equal heights');
}

// Measure every visible tab together, not just the focused one.
async function checkWrappedDeviceTabs(page) {
  const strip=page.locator('.device-review-head .device-form-tabs');
  const expected=['General','Hardware','Software & Firmware','Networking','Notes'];
  for(const theme of ['light','dark']){
    await page.evaluate(value=>caffootSetTheme(value),theme);
    for(const width of [1440,701,700,390,320]){
      await page.setViewportSize({width,height:width<=700?844:950});
      const geometry=await strip.evaluate(el=>{
        const bounds=el.getBoundingClientRect();
        const tabs=[...el.querySelectorAll('[role="tab"]')].filter(tab=>!tab.hidden).map(tab=>{
          const b=tab.getBoundingClientRect();
          return {label:tab.textContent,width:b.width,height:b.height,top:b.top,
            fits:b.left>=bounds.left-1&&b.right<=bounds.right+1};
        });
        const shell=el.closest('.device-editor-dialog');
        const footer=shell.querySelector('.device-review-footer');
        const f=footer.getBoundingClientRect();
        return {tabs,height:shell.offsetHeight,rows:new Set(tabs.map(tab=>Math.round(tab.top))).size,
          overflow:el.scrollWidth-el.clientWidth,documentOverflow:document.documentElement.scrollWidth-innerWidth,
          footerVisible:f.top>=0&&f.bottom<=innerHeight+1};
      });
      assert.deepEqual(geometry.tabs.map(tab=>tab.label),expected);
      assert.equal(geometry.height,820,JSON.stringify({theme,width,geometry}));
      assert.ok(geometry.tabs.every(tab=>tab.fits),JSON.stringify({theme,width,geometry}));
      assert.ok(geometry.overflow<=1&&geometry.documentOverflow<=1&&geometry.footerVisible,JSON.stringify({theme,width,geometry}));
      if(width<=700)assert.ok(geometry.tabs.every(tab=>tab.height>=44),JSON.stringify({theme,width,geometry}));
      const diagnostic=JSON.stringify({theme,width,geometry});
      if(width===1440||width===701)assert.equal(geometry.rows,1,diagnostic);
      if(width===390||width===320){
        const rows=[...new Set(geometry.tabs.map(tab=>Math.round(tab.top)))].map(top=>
          geometry.tabs.filter(tab=>Math.round(tab.top)===top).map(tab=>tab.label));
        const expectedRows=width===390?[expected.slice(0,3),expected.slice(3)]:
          [expected.slice(0,2),expected.slice(2,4),expected.slice(4)];
        assert.deepEqual(rows,expectedRows,diagnostic);
      }
      if(width===390){
        await strip.getByRole('tab',{name:'Software & Firmware',exact:true}).focus();
        await page.keyboard.press('ArrowRight');
        const next=strip.getByRole('tab',{name:'Networking',exact:true});
        assert.equal(await next.getAttribute('aria-selected'),'true');
        assert.ok(await next.evaluate(el=>el===document.activeElement));
        await page.keyboard.press('ArrowLeft');
        assert.equal(await strip.getByRole('tab',{name:'Software & Firmware',exact:true}).getAttribute('aria-selected'),'true');
        await page.keyboard.press('Home');
        assert.equal(await strip.getByRole('tab',{name:'General',exact:true}).getAttribute('aria-selected'),'true');
      }
    }
  }
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(()=>caffootSetTheme('light'));
  await strip.getByRole('tab',{name:'General',exact:true}).click();
}

async function checkNativeDevices({page}) {
  await page.evaluate(() => {switchTab('devices'); openDeviceModal('visual-device-4');});
  const form = page.locator('#device-editor-form');
  await form.waitFor();
  const general = page.locator('#device-form-tab-general');
  await general.focus();
  await page.keyboard.press('End');
  assert.equal(await page.locator('#device-form-tab-notes').getAttribute('aria-selected'), 'true');
  await page.keyboard.press('Home');
  assert.equal(await general.getAttribute('aria-selected'), 'true');
  assert.equal(await page.locator('#dev-name').inputValue(), 'Reception-PC');
  assert.ok(await page.locator('#dev-type').isDisabled());
  await checkWrappedDeviceTabs(page);
  await checkSoftwareAlignment(page);
  await general.click();
  const mount = page.locator('#dev-mount-type');
  assert.equal(await mount.inputValue(), 'Desktop');
  assert.equal(await mount.locator('option[value="Wall Mounted"]').count(), 0);
  if(await mount.evaluate(select=>getComputedStyle(select).appearance==='base-select')){
    await mount.click();
    assert.ok(await mount.evaluate(select=>select.matches(':open')));
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    assert.ok(await form.isVisible());
    assert.equal(await mount.inputValue(),'Desktop');
    assert.ok(await mount.evaluate(select=>!select.matches(':open')));
  }
  await mount.selectOption('On A Desk');
  assert.equal(await mount.inputValue(), 'On A Desk');
  await mount.selectOption('Desktop');
  await page.locator('.device-editor-dialog [data-action="device-editor-back"]').click();
  const details=page.getByRole('tablist',{name:'Device detail sections'});
  await checkResponsiveTabStrip(page,details,{wrap:true});
  for(const theme of ['light','dark']){
    await page.evaluate(theme=>caffootSetTheme(theme),theme);
    for(const width of [1440,390,320]){
      await page.setViewportSize({width,height:width===1440?950:844});
      const tabs=details.getByRole('tab');
      assert.equal(await details.evaluate(el=>getComputedStyle(el).padding),'5px 18px 0px');
      const last=await tabs.count()-1;
      await tabs.first().focus();
      for(const [key,index] of [['ArrowRight',1],['End',last],['ArrowRight',0],['ArrowLeft',last],['Home',0]]){
        await page.keyboard.press(key);
        const selected=tabs.nth(index);
        assert.ok(await selected.evaluate(tab=>tab===document.activeElement && tab.tabIndex===0 &&
          tab.getAttribute('aria-selected')==='true' && !document.getElementById(tab.getAttribute('aria-controls')).hidden),
          [theme,width,key,index].join(' '));
        assert.equal(await details.locator('[tabindex="0"]').count(),1);
        assert.ok(await selected.evaluate(tab=>{
          const style=getComputedStyle(tab);
          return style.boxShadow.includes('inset') && style.boxShadow.includes('1px') && style.outlineStyle==='solid' &&
            style.outlineOffset==='-5px' && style.borderBottomWidth==='0px';
        }),'Show focus inside the thin selection line');
        assert.equal(await page.locator('.device-details-panel:visible').count(),1);
      }
    }
  }
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(()=>caffootSetTheme('light'));
  await page.getByRole('button', {name: 'Close device details', exact: true}).click();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  await page.getByRole('tab',{name:'Device Inventory',exact:true}).click();
  const opener=page.locator('.device-name[data-action="view-device"]').first();
  await opener.press('Enter');
  await details.waitFor();
  await page.keyboard.press('Tab');
  assert.ok(await details.getByRole('tab').first().evaluate(tab=>tab===document.activeElement));
  await page.keyboard.press('End');
  await page.keyboard.press('Escape');
  await page.locator('#modal-container').waitFor({state:'hidden'});
  assert.ok(await opener.evaluate(button=>button===document.activeElement));
  await page.evaluate(()=>openDeviceModal());
  await page.locator('#dev-type').selectOption('Desktop');
  await page.locator('#device-form-tab-software').click();
  const picker=page.locator('[data-review-picker="software"]');
  const search=picker.locator('[data-review-search="software"]');
  await page.selectOption('#platform-select',{label:'Windows'},{force:true});
  await page.selectOption('#device-software-category',{label:'Security'},{force:true});
  const options=picker.locator('.device-review-check-item:visible');
  assert.ok(await options.count()>1);
  await search.fill('Bitwarden');
  assert.equal(await options.count(),1);
  await search.fill('');
  await page.selectOption('#device-software-category',{label:'All Categories'},{force:true});
  assert.ok(await options.count()>10);
  await page.evaluate(()=>{closeModal(true);openDeviceModal()});
  await page.selectOption('#dev-category',{label:'Networking'},{force:true});
  assert.ok(await page.locator('#dev-type option[value="NAS"]').evaluate(option=>option.hidden));
  assert.ok(!await page.locator('#dev-type option[value="Switch"]').evaluate(option=>option.hidden));
  await page.locator('#dev-type').selectOption('Switch');
  await page.locator('#dev-mount-type').selectOption('Rack Mounted');
  assert.ok(await page.locator('#device-form-panel-general #physical-model').isVisible());
  await page.selectOption('#dev-manufacturer-select',{label:'Ubiquiti'},{force:true});
  await page.selectOption('#dev-model-select',{label:'USW-24-POE'},{force:true});
  const ports=page.locator('#device-detail-port-count');
  assert.equal(await ports.inputValue(),'26');
  const budget=page.locator('#device-detail-poe-budget');
  assert.equal(await budget.inputValue(),'95');
  assert.equal(await page.locator('#device-editor-form .device-model-specifications').count(),0);
  await page.locator('#device-form-tab-hardware').click();
  await budget.fill('');
  await general.click();
  await page.selectOption('#dev-model-select',{label:'USW-16-POE'},{force:true});
  assert.equal(await ports.inputValue(),'18');
  assert.equal(await budget.inputValue(),'');
  await page.selectOption('#dev-model-select',{label:'USW-Ultra'},{force:true});
  assert.equal(await ports.inputValue(),'8');
  await page.locator('#device-form-tab-hardware').click();
  const supply=page.getByLabel('Installed Power Supply',{exact:true});
  assert.equal(await supply.locator('option').count(),6);
  await supply.selectOption({label:'60 W AC · 52 W'});
  assert.equal(await supply.count(),0);
  await general.click();
  assert.equal(await budget.inputValue(),'52');
  await page.selectOption('#dev-model-select',{label:'USW-24-POE'},{force:true});
  assert.equal(await budget.inputValue(),'52');
  assert.equal(await ports.inputValue(),'26');
  await page.locator('#device-form-tab-hardware').click();
  await page.locator('.equipment-face svg[data-layout="Documented"] [data-endpoint="26"]').waitFor();
  assert.equal(await page.locator('.equipment-face [data-art-connector="rj45"]').count(),24);
  const first=page.locator('[data-endpoint="1"]');
  await first.press('Space');
  await first.press('Shift+ArrowRight');
  assert.equal(await page.locator('[data-endpoint][aria-checked=true]').count(),2);
  await page.keyboard.press('End');
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.endpoint),'26');
  await ports.fill('7');
  await page.waitForFunction(()=>document.querySelectorAll('[data-endpoint]').length===7);
  assert.equal(await page.locator('.equipment-face svg').getAttribute('data-layout'),'Schematic');
  await page.setViewportSize({width:320,height:844});
  await page.locator('.equipment-preview.mobile').waitFor();
  const hit=await first.locator('.hit').boundingBox();
  assert.ok(Math.min(hit.width,hit.height)>=44);
  await general.click();
  await page.locator('.equipment-preview').waitFor({state:'detached'});
  await page.evaluate(()=>closeModal(true));
  await page.setViewportSize({width:1440,height:950});
}

// Check fresh defaults without modifying saved inventory or the user's deliberate selection.
function editorLayout(required,extra={},edit=false) {
  return {root:'#modal-content > .device-editor-dialog',required,role:'Devices editor',cap:1320,
    source:'interface/screens/device-details.html',rules:width=>{
      const action=text=>({count:1,text,...(width<=700?{min:{height:44}}:{})});
      return {'.device-review-footer [type="submit"]':action('Save Device'),
        ...(edit?{'.device-review-footer [data-action="device-editor-back"]':action('Back To Details')}:
          {'.device-review-footer [data-action="close-modal"]':action('Cancel')}),...extra};
    }};
}

async function prepareManualRecorder({page,python,tmp}) {
  await checkDeviceSuggestions(page);
  python(`import sqlite3, sys, json
from pathlib import Path
with sqlite3.connect(Path(sys.argv[1]) / 'inventory.sqlite3') as db:
    db.execute("UPDATE inventory_settings SET value_json=json_insert(value_json,'$[#]','NVR') WHERE key='deviceTypes'")
    db.execute("INSERT INTO equipment_lifecycle_types(name,years) VALUES('NVR',3)")
    # Simulate an older installation before the new suggestions are loaded.
    settings = {
        'hardwareCatalogue': [dict(id='localMaker', type='Switch', manufacturer='MikroTik', model=''),
                              dict(id='localModel', type='Switch', manufacturer='MikroTik', model='RB260GS')],
        'hardwareSeedPreferences': {
            'model:["Switch","MikroTik","RB260GSP"]': dict(label='Training Switch', hidden=False),
            'model:["Switch","MikroTik","CSS318-16G-2S+IN"]': dict(label='Hidden Switch', hidden=True)},
        'installedSoftware': [dict(key='customSoftware_dns', label='Pi hole', deviceTypes=['Desktop'], archived=True),
                              dict(key='customSoftware_filter', label='Pi-hole', deviceTypes=['Desktop'])]
    }
    for key, value in settings.items():
        db.execute("INSERT OR REPLACE INTO inventory_settings VALUES(?,?)", (key,json.dumps(value)))`,[tmp]);
}

// Exercise the shared controls and real saves with a disposable catalogue.
async function checkPhysicalCatalogue({page}, capture=async()=>{}) {
  await page.evaluate(()=>{switchTab('devices');activeDeviceDetailsTab='models';renderContent();});
  await page.locator('#model-search').fill('MikroTik');
  const models=page.locator('[data-model-row]:not([hidden])');
  assert.equal(await models.count(),11);
  assert.equal(await models.locator('[data-action="model-edit"][data-name="localModel"]').count(),1);
  assert.equal(await models.locator('[data-action="built-in-model-edit"]').count(),10);
  assert.equal(await models.getByText('Training Switch',{exact:true}).count(),1);
  await page.evaluate(()=>openHardwareManufacturerManager('localMaker'));
  const scope=page.locator('#manufacturer-form input:checked');
  assert.deepEqual(await scope.evaluateAll(nodes=>nodes.map(node=>[node.value,node.disabled])),[['Switch',false]]);
  assert.doesNotMatch(await page.locator('#manufacturer-form').innerText(),/__caffoot_builtin_/);
  await page.evaluate(()=>{closeModal(true);openDeviceModal();});
  await page.locator('#dev-type').selectOption('Switch');
  assert.ok(await page.locator('#device-form-panel-general #physical-manufacturer').isVisible());
  await page.locator('#dev-manufacturer-select + .caffoot-select-host button').press('Enter');
  await page.getByRole('listbox').getByRole('option',{name:'MikroTik',exact:true}).press('Enter');
  const modelChoices=await page.locator('#dev-model-select option').allTextContents();
  assert.equal(modelChoices.filter(name=>name==='RB260GS').length,1);
  assert.ok(modelChoices.includes('Training Switch')&&modelChoices.includes('CRS305-1G-4S+IN'));
  assert.ok(!modelChoices.includes('RB260GSP')&&!modelChoices.includes('Hidden Switch')&&!modelChoices.includes('CSS318-16G-2S+IN'));
  await page.locator('#device-form-tab-general').click();
  await page.locator('#dev-type').selectOption('Router');
  assert.equal(await page.locator('#dev-manufacturer-select option[value="MikroTik"]').count(),0);
  await page.evaluate(()=>{closeModal(true);activeDeviceDetailsTab='software';renderContent();});
  await page.locator('[data-action="software-custom-restore"][data-name="customSoftware_dns"]').press('Enter');
  const restored=await persisted(page,s=>s.settings.installedSoftware.some(x=>x.key==='customSoftware_dns'&&x.archived===false),'Pi hole');
  assert.deepEqual(restored.settings.installedSoftware.map(x=>[x.key,x.label]),
    [['customSoftware_dns','Pi hole'],['customSoftware_filter','Pi-hole']]);
  assert.equal(await page.locator('[data-name="catalogSoftware_pi_hole"]').count(),0);
  await page.evaluate(()=>{activeDeviceDetailsTab='overview';switchTab('devices');openManageTypesModal();});
  const manager=page.locator('.device-catalogue-manager');
  const button=(action,name)=>manager.locator('[data-action="'+action+'"][data-name="'+name+'"]');
  const profiles=require('../../interface/device-type-profiles.json').profiles;
  for(const key of ['Unknown','Server - Virtual','IP Phone','Desktop',...Object.keys(profiles)]){
    assert.ok(await button('rename-device-catalogue-entry',key).isDisabled());
    assert.ok(await button('delete-device-type-or-location',key).isDisabled());
    assert.equal(await button('change-device-type-availability',key).count(),['Unknown','Server - Virtual'].includes(key)?0:1);
  }
  const nvr='__caffoot_builtin_nvr__';
  assert.doesNotMatch(await manager.innerText(),/__caffoot/);
  await button('change-device-type-availability',nvr).click();
  await manager.getByRole('button',{name:'Unarchive NVR',exact:true}).waitFor();
  await manager.getByRole('button',{name:'Unarchive NVR',exact:true}).click();
  await manager.getByRole('button',{name:'Archive NVR',exact:true}).waitFor();
  assert.ok(await button('rename-device-catalogue-entry','NVR').isEnabled());
  assert.ok(await button('delete-device-type-or-location','NVR').isEnabled());
  await manager.locator('#device-catalogue-search-input').fill('NVR');
  await manager.getByText('NVR (Manually Added)',{exact:true}).waitFor();
  await capture(page,'device-types');
  await page.evaluate(()=>closeModal(true));
  const form=page.locator('#device-editor-form');
  const save=async()=>{
    await page.locator('button[form="device-editor-form"][type="submit"]').click();
    await page.locator('#modal-container').waitFor({state:'hidden'});
  };
  await page.evaluate(()=>openDeviceModal());
  await form.locator('#dev-type').selectOption({value:'NVR'});
  assert.equal(await form.locator('#device-detail-camera-channel-count').count(),0);
  await form.locator('#dev-name').fill('Legacy recorder');
  await form.locator('#dev-location').selectOption('Office');
  await save();
  const choices={
    'Environmental Sensor':['sensor-type','Temperature And Humidity'],
    'Tape Drive':['tape-drive-type','Tape Library'],
    Modem:['modem-type','Cellular'],Scanner:['scanner-type','Handheld'],Printer:['printer-type','Multifunction']
  };
  for(const [key,profile] of Object.entries({...profiles,Scanner:{label:'Scanner'},Printer:{label:'Printer'}})){
    const name=profile.label;
    await page.evaluate(()=>openDeviceModal());
    await form.locator('#dev-name').fill('Office '+name);
    await form.locator('#dev-location').selectOption('Office');
    await form.locator('#dev-type').selectOption({value:key});
    const placement=form.locator('#dev-mount-type');
    if(profile.placements){
      assert.equal(await placement.inputValue(),'Unknown',name);
      assert.deepEqual(await placement.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value).filter(Boolean)),profile.placements);
    }
    const control=id=>form.locator('#device-detail-'+id);
    if(choices[name]){
      const [id,value]=choices[name];
      const field=control(id);
      assert.equal(await field.inputValue(),'');
      assert.equal(await field.locator('option:checked').innerText(),'Not Recorded');
      assert.ok(await field.evaluate(node=>!!node.closest('.device-editor-identity-fields')));
      await field.selectOption(value);
      if(name==='Scanner'){
        assert.equal(await placement.inputValue(),'Not Applicable');
        assert.equal(await control('scanner-document-size').count(),0);
        await capture(page,'handheld-scanner');
      }
    }
    if(name==='Drive Array')await placement.selectOption('On A Desk');
    await page.locator('#device-form-tab-hardware').click();
    if(name==='Scanner'){
      await form.locator('.peripheral-methods').getByRole('button',{name:'USB',exact:true}).click();
      assert.equal(await control('scanner-connection-method').inputValue(),'USB');
    }
    if(name==='Environmental Sensor')await control('power-input').selectOption('Battery');
    if(name==='Tape Drive')await control('tape-slot-count').fill('16');
    if(name==='PoE Injector')await control('poe-channel-count').fill('4');
    if(name==='NVR'){
      await control('port-count').fill('8');
      await control('poe-support').selectOption('some');
      await control('poe-port-count').fill('4');
      await control('camera-channel-count').fill('16');
      await control('drive-count').fill('2');
      await control('storage').fill('8');
      await control('storage-unit').selectOption('TB');
      await capture(page,'nvr-hardware');
    }
    if(name==='Drive Array'){
      await control('drive-bay-count').fill('8');
      await control('installed-drive-count').fill('9');
      await form.evaluate(editor=>editor.requestSubmit());
      await form.locator('#device-editor-field-error').waitFor();
      assert.equal(await page.evaluate(()=>document.activeElement.id),'device-detail-installed-drive-count');
      await control('installed-drive-count').fill('0');
      const connections=form.getByRole('group',{name:'Storage Connection Method'});
      const fibre=connections.getByRole('checkbox',{name:'Fibre Channel'});
      const iscsi=connections.getByRole('checkbox',{name:'iSCSI'});
      await fibre.press('Space');
      await page.keyboard.press('Tab');
      assert.ok(await iscsi.evaluate(input=>input===document.activeElement));
      await page.keyboard.press('Space');
      assert.ok(await fibre.isChecked()&&await iscsi.isChecked());
      await capture(page,'drive-array');
    }
    assert.doesNotMatch(await page.locator('#modal-content').innerText(),/__caffoot/);
    await save();
    const record=(await state(page)).devices.find(d=>d.name==='Office '+name);
    assert.equal(record.type,key);
    if(name==='Drive Array'){
      assert.equal(record.typeDetails.installedDriveCount,'0');
      assert.deepEqual(record.typeDetails.storageConnectionMethods,['Fibre Channel','iSCSI']);
    }
    if(name==='NVR')assert.equal(record.typeDetails.poePortCount,4);
    await page.evaluate(id=>openDeviceDetailView(id),record.id);
    const overview=page.locator('#device-details-panel-overview');
    assert.ok((await overview.innerText()).includes(name));
    if(choices[name])assert.ok((await overview.innerText()).includes(choices[name][1]));
    await page.locator('#device-details-tab-hardware').click();
    const hardware=await page.locator('#device-details-panel-hardware').innerText();
    if(choices[name]){
      const classification=choices[name][0].replaceAll('-',' ');
      assert.ok(!hardware.toLowerCase().includes(classification));
      if(name==='Scanner')assert.match(hardware,/Placement\s+Not Applicable[\s\S]*Scanner Connection Method\s+USB/i);
      else assert.ok(!hardware.includes(choices[name][1]));
    }
    if(name==='Drive Array')assert.match(hardware,/Fibre Channel, iSCSI/);
    if(name==='Tape Drive')assert.match(hardware,/Tape Slots\s+16/i);
    await page.evaluate(()=>closeModal(true));
    await page.evaluate(id=>openDeviceModal(id),record.id);
    await form.waitFor();
    await page.locator('#device-form-tab-notes').click();
    await form.locator('#dev-notes').fill('Reviewed');
    await save();
    const edited=(await state(page)).devices.find(d=>d.id===record.id);
    assert.deepEqual(edited.typeDetails,record.typeDetails);
    await page.evaluate(id=>duplicateDevice(id),record.id);
    await form.locator('#dev-name').fill('Spare '+name);
    await save();
    const copy=(await state(page)).devices.find(d=>d.name==='Spare '+name);
    assert.deepEqual(copy.typeDetails,record.typeDetails);
    assert.notEqual(copy.id,record.id);
  }
  const pending=page.waitForEvent('download');
  await page.evaluate(()=>downloadInventoryReportCsv('devices'));
  const csv=require('node:fs').readFileSync(await (await pending).path(),'utf8');
  assert.match(csv,/NVR \(Manually Added\)/);
  assert.match(csv,/Office NVR.*NVR/);
  assert.doesNotMatch(csv,/__caffoot_builtin/);
}

async function chooseOptionByKey(page,select,key){
  await select.focus();
  const picker=await select.evaluate(element=>getComputedStyle(element).appearance==='base-select');
  if(picker){
    await page.keyboard.press('Space');
    assert.ok(await select.evaluate(element=>element.matches(':open')));
  }
  await page.keyboard.press(key);
  if(picker){
    await page.keyboard.press('Enter');
    assert.ok(await select.evaluate(element=>!element.matches(':open')));
  }
}

async function checkIpDevices({page,python,tmp}, capture=async()=>{}) {
  const officePhone=page.locator('.equipment-face[data-key="ip-phone"] svg');
  const form=page.locator('#device-editor-form');
  const type=form.locator('#dev-type'), placement=form.locator('#dev-mount-type');
  const power=form.locator('#device-detail-power-input'), camera=form.locator('#device-detail-camera-type');
  const values=control=>control.locator('option').evaluateAll(options=>options.map(option=>option.value));
  const inputs=['','PoE','PoE+','PoE++','Passive PoE','DC Adapter','AC Mains','Other'];
  const save=async()=>{
    await page.locator('button[form="device-editor-form"][type="submit"]').click();
    await page.locator('#modal-container').waitFor({state:'hidden'});
  };
  await page.evaluate(()=>switchTab('devices'));
  for(const phone of [false,true]){
    const kind=phone?'IP Phone':'IP Camera', name='Fictional '+kind;
    await page.evaluate(()=>openDeviceModal());
    await form.locator('#dev-name').fill(name);
    await form.locator('#dev-location').selectOption('Office');
    if(!phone){
      await type.selectOption('__caffoot_builtin_environmental_sensor__');
      await page.locator('#device-form-tab-hardware').click();
      await form.locator('#device-detail-power-input + .caffoot-select-host button').click();
      await page.keyboard.type('Battery');
      await page.keyboard.press('Enter');
      assert.equal(await power.inputValue(),'Battery');
      await page.locator('#device-form-tab-general').click();
      await type.selectOption('IP Phone');
      assert.equal(await form.locator('#device-detail-ip-phone-type').count(),0);
      await page.locator('#device-form-tab-hardware').click();
      assert.equal(await power.inputValue(),'');
      assert.deepEqual(await values(power),inputs);
      await page.locator('#device-form-tab-general').click();
      await type.selectOption('Access Point');
      assert.equal(await power.inputValue(),'');
      assert.deepEqual(await values(power),inputs);
      assert.equal(await placement.inputValue(),'Unknown');
    }
    await type.selectOption('Switch');
    await placement.selectOption(phone?'Shelf Mounted':'Rack Mounted');
    await type.selectOption(kind);
    assert.equal(await placement.inputValue(),'Unknown');
    assert.equal(await form.locator('#dev-rack-id').inputValue(),'');
    assert.equal(await form.locator('#dev-shelf-rack').inputValue(),'');
    assert.match(await form.locator('#device-form-mounting-options').innerText(),/Placement & Location/);
    assert.equal(await camera.count(),phone?0:1);
    if(!phone){
      assert.ok(await form.locator('#device-form-panel-general .device-editor-identity-fields #device-detail-camera-type').isVisible());
      assert.deepEqual(await values(camera),['','Bullet Camera','Dome Camera','Turret Camera','PTZ Camera']);
      assert.equal(await camera.locator('option:checked').innerText(),'Not Recorded');
      await chooseOptionByKey(page,camera,'End');
      assert.equal(await camera.inputValue(),'PTZ Camera');
      await type.selectOption('IP Phone');
      assert.equal(await camera.count(),0);
      await type.selectOption(kind);
      assert.equal(await camera.inputValue(),'PTZ Camera');
      await capture(page,'camera-add',camera);
    }
    if(phone){
      assert.equal(await form.locator('#device-detail-ip-phone-type').count(),0);
      assert.ok(await placement.isVisible());
      assert.deepEqual(await values(placement),['','Unknown','On A Desk','Wall Mounted']);
      await placement.selectOption('Wall Mounted');
      await officePhone.waitFor({state:'visible'});
    }else{
      await chooseOptionByKey(page,placement,'End');
    }
    assert.equal(await placement.inputValue(),phone?'Wall Mounted':'Pole Mounted');
    await capture(page,phone?'phone-placement':'camera-placement',placement);
    await page.locator('#device-form-tab-hardware').click();
    assert.equal(await power.inputValue(),'');
    assert.equal(await form.locator('#device-detail-network-connection').inputValue(),'');
    assert.deepEqual(await values(power),inputs);
    assert.equal(await form.locator('#device-form-panel-hardware #device-detail-camera-type').count(),0);
    const control=power;
    await control.focus();
    assert.ok(await control.evaluate(field=>field===document.activeElement));
    await chooseOptionByKey(page,control,phone?'End':'ArrowDown');
    const selected=phone?'Other':'PoE';
    assert.equal(await power.inputValue(),selected);
    await capture(page,phone?'phone-hardware':'camera-hardware',control);
    if(!phone){
      await camera.evaluate(select=>select.add(new Option('Unsupported','Unsupported',false,true)));
      await form.evaluate(editor=>editor.requestSubmit());
      await form.locator('#device-editor-field-error').waitFor({state:'visible'});
      assert.equal(await page.evaluate(()=>document.activeElement.id),'device-detail-camera-type');
      assert.equal(await camera.getAttribute('aria-invalid'),'true');
      assert.equal(await placement.inputValue(),'Pole Mounted');
      assert.equal(await power.inputValue(),'PoE');
      await camera.selectOption('PTZ Camera');
    }
    await save();
    const record=(await state(page)).devices.find(d=>d.name===name);
    assert.equal(record.typeDetails.powerInput,selected);
    assert.equal(record.typeDetails.cameraType,phone?undefined:'PTZ Camera');
    assert.equal(record.mountType,phone?'Wall Mounted':'Pole Mounted');
    assert.ok(!record.primaryIp&&!record.rackId&&!record.rackShelfAccessoryId);
    await page.evaluate(id=>openDeviceDetailView(id),record.id);
    const overview=page.locator('#device-details-panel-overview');
    if(phone){
      assert.doesNotMatch(await overview.innerText(),/Camera Type/i);
      assert.doesNotMatch(await overview.innerText(),/IP Phone Type/i);
      assert.match(await overview.innerText(),/Placement\s+Wall Mounted/i);
      assert.equal(record.typeDetails.ipPhoneType,'Desktop');
      await officePhone.waitFor({state:'visible'});
    }
    else {
      assert.match(await overview.innerText(),/Camera Type\s+PTZ Camera/i);
      await capture(page,'camera-overview',overview.getByText('PTZ Camera',{exact:true}));
    }
    await page.locator('#device-details-tab-hardware').click();
    const hardware=await page.locator('#device-details-panel-hardware').innerText();
    assert.ok(hardware.includes(selected));
    assert.doesNotMatch(hardware,/Camera Type|PTZ Camera/i);
    if(!phone)await capture(page,'camera-details-hardware',page.locator('#device-details-panel-hardware').getByText('PoE',{exact:true}));
    await page.evaluate(()=>closeModal(true));
    await page.evaluate(id=>openDeviceModal(id),record.id);
    if(phone)await officePhone.waitFor({state:'visible'});
    else{
      await camera.waitFor({state:'visible'});
      assert.equal(await camera.inputValue(),'PTZ Camera');
      await capture(page,'camera-edit',camera);
    }
    await page.locator('#device-form-tab-hardware').click();
    assert.equal(await power.inputValue(),selected);
    await power.selectOption('');
    await save();
    assert.ok(!Object.hasOwn((await state(page)).devices.find(d=>d.id===record.id).typeDetails,'powerInput'));
    await page.evaluate(id=>duplicateDevice(id),record.id);
    assert.equal(await placement.inputValue(),record.mountType);
    await form.locator('#dev-name').fill(name+' copy');
    await save();
    const copy=(await state(page)).devices.find(d=>d.name===name+' copy');
    assert.notEqual(copy.id,record.id);
    assert.equal(copy.mountType,record.mountType);
    assert.equal(copy.typeDetails.cameraType,record.typeDetails.cameraType);
    if(phone)assert.equal(copy.typeDetails.ipPhoneType,'Desktop');
    if(!phone){
      await page.evaluate(id=>openDeviceModal(id),copy.id);
      await camera.selectOption('');
      await save();
      await page.evaluate(id=>openDeviceDetailView(id),copy.id);
      assert.match(await overview.innerText(),/Camera Type\s+Not Recorded/i);
      await page.evaluate(()=>closeModal(true));
    }
  }
  // Older Mobile/Battery values are still reviewable. New copies must use the office profile.
  const legacy=(await state(page)).devices.find(d=>d.name==='Fictional IP Phone');
  python(`
import sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("UPDATE inventory_devices SET record_json=json_set(record_json,'$.typeDetails.ipPhoneType','Mobile',"
               "'$.typeDetails.powerInput','Battery','$.mountType','Not Applicable') WHERE id=?", (sys.argv[2],))
`,[path.join(tmp,'inventory.sqlite3'),legacy.id]);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(id=>{switchTab('devices');openDeviceDetailView(id);},legacy.id);
  await officePhone.waitFor({state:'visible'});
  assert.match(await page.locator('#device-details-panel-overview').innerText(),/IP Phone Type\s+Mobile/i);
  await page.locator('#device-details-tab-hardware').click();
  assert.match(await page.locator('#device-details-panel-hardware').innerText(),/Battery/);
  await page.evaluate(()=>closeModal(true));
  await page.evaluate(id=>openDeviceModal(id),legacy.id);
  await officePhone.waitFor({state:'visible'});
  assert.equal(await form.locator('#device-detail-ip-phone-type').count(),0);
  assert.ok(await placement.isHidden());
  assert.equal(await placement.inputValue(),'Not Applicable');
  await form.locator('#dev-name').fill('Retained handset');
  await page.locator('#device-form-tab-hardware').click();
  assert.equal(await power.inputValue(),'Battery');
  await save();
  await page.evaluate(id=>duplicateDevice(id),legacy.id);
  assert.equal(await placement.inputValue(),'Unknown');
  assert.equal(await power.inputValue(),'');
  assert.deepEqual(await values(power),inputs);
  await placement.selectOption('On A Desk');
  await form.locator('#dev-name').fill('New office telephone');
  await save();
  const saved=(await state(page)).devices;
  const original=saved.find(d=>d.id===legacy.id),copy=saved.find(d=>d.name==='New office telephone');
  assert.equal(original.typeDetails.ipPhoneType,'Mobile');
  assert.equal(original.typeDetails.powerInput,'Battery');
  assert.equal(original.mountType,'Not Applicable');
  assert.equal(copy.typeDetails.ipPhoneType,'Desktop');
  assert.equal(copy.typeDetails.powerInput,undefined);
  assert.equal(copy.mountType,'On A Desk');
}

async function checkMountingDefaults({page}) {
  const layout=layoutSuite({
    shelf:editorLayout('#dev-shelf-rack',{'#racked-options':{count:0,present:1}}),
    rack:editorLayout('#racked-options',{'[data-action="create-rack-from-device"]':{count:1,reachable:true,title:true}}),
    create:{root:'#modal-content > .rack-modal[role="dialog"]',required:'#rack-name',role:'Racks editor',
      source:'interface/screens/racks.html',cap:580,gutter:10,rules:width=>({
        '.rack-form-actions button':{count:2,reachable:true,title:true,...(width<=700?{min:{height:44}}:{})},
        '[data-action="cancel-rack-from-device"]':{count:1}
      })},
    duplicate:editorLayout('#dev-mount-type',{'#racked-options':{count:0,present:1}},true)
  });
  const before = await state(page);
  // A fictional in-memory custom type exercises the display collision without saving it.
  await page.evaluate(() => {appState.deviceTypes.push('Workstation PC'); switchTab('devices'); openDeviceModal();});
  const form = page.locator('#device-editor-form');
  await form.waitFor();
  const type = form.locator('#dev-type');
  const mount = form.locator('#dev-mount-type');
  const labels=await type.locator('option').evaluateAll(options=>options.filter(option=>option.value&&!option.hidden).map(option=>option.textContent));
  assert.deepEqual(labels,[...labels].sort((a,b)=>a.localeCompare(b,undefined,{sensitivity:'base'})));
  const choices = {
    'Server - Physical': ['Rack Mounted','Floor Standing','Shelf Mounted','On A Desk','Unknown'],
    Desktop: ['On A Desk','Under-Desk Mounted','Shelf Mounted','Floor Standing','Unknown'],
    Laptop: ['Not Applicable'],
    Tablet: ['Not Applicable'],
    Switch: ['Rack Mounted','On A Desk','Under-Desk Mounted','Shelf Mounted','Wall Mounted','DIN Rail Mounted','Unknown'],
    'Layer 3 Switch': ['Rack Mounted','On A Desk','Under-Desk Mounted','Shelf Mounted','Wall Mounted','DIN Rail Mounted','Unknown'],
    Router: ['Rack Mounted','On A Desk','Under-Desk Mounted','Shelf Mounted','Wall Mounted','DIN Rail Mounted','Unknown'],
    Firewall: ['Rack Mounted','On A Desk','Under-Desk Mounted','Shelf Mounted','Wall Mounted','DIN Rail Mounted','Unknown'],
    NAS: ['Rack Mounted','On A Desk','Under-Desk Mounted','Shelf Mounted','Floor Standing','Unknown'],
    Printer: ['On A Desk','Shelf Mounted','Floor Standing','Unknown'],
    Scanner: ['On A Desk','Shelf Mounted','Floor Standing','Unknown'],
    'IP Phone': ['Unknown','On A Desk','Wall Mounted'],
    'IP Camera': ['Unknown','On A Desk','Ceiling Mounted','Wall Mounted','Pole Mounted'],
    'Access Point': ['Ceiling Mounted','Wall Mounted','Pole Mounted','On A Desk','Shelf Mounted','Unknown'],
    'Wireless LAN Controller': ['Rack Mounted','On A Desk','Under-Desk Mounted','Shelf Mounted','Wall Mounted','DIN Rail Mounted','Unknown'],
    PDU: ['Rack Mounted','Under-Desk Mounted','On A Desk','Shelf Mounted','Wall Mounted','Floor Standing','Unknown'],
    UPS: ['Rack Mounted','Under-Desk Mounted','On A Desk','Shelf Mounted','Floor Standing','Unknown'],
    Unknown: ['Unknown','On A Desk','Shelf Mounted','Rack Mounted','Wall Mounted','Floor Standing'],
    'Workstation PC': ['Unknown','On A Desk','Shelf Mounted','Rack Mounted','Wall Mounted','Floor Standing']
  };
  for (const [name, expected] of Object.entries(choices)) {
    // Select the stored key explicitly: a custom key can match another option's label.
    await type.selectOption({value: name});
    assert.equal(await type.inputValue(), name);
    assert.equal(await mount.inputValue(), expected.includes('Unknown')?'Unknown':'Not Applicable', name);
    assert.deepEqual(await mount.locator('option').evaluateAll(options=>options.map(option=>option.value).filter(Boolean)), expected, name);
    if(['Laptop','Tablet'].includes(name)){
      assert.ok(await form.locator('#device-form-mounting-options').isHidden(),name);
      assert.ok(await form.locator('#dev-location').isVisible(),name);
      assert.equal(await form.locator('#device-recorded-rack-shelf').count(),0,name);
    }else assert.ok(await form.locator('#device-form-mounting-options').isVisible(),name);
  }
  assert.equal(await type.locator('option:checked').innerText(), 'Workstation PC (Manually Added)');
  await type.selectOption('Desktop');
  assert.equal(await type.locator('option:checked').innerText(), 'Workstation PC');
  assert.equal(await mount.locator('option:checked').innerText(), 'Unknown');
  await checkSoftwareAlignment(page);
  await page.locator('#device-form-tab-general').click();
  assert.ok(await form.locator('#racked-options').isHidden());
  assert.equal(await mount.locator('option[value="Shelf Mounted"]').innerText(), 'On A Shelf');
  assert.equal(await mount.locator('option[value="Under-Desk Mounted"]').innerText(), 'Under A Desk');
  const rackHint=form.locator('#device-rack-position-hint');
  assert.ok(await rackHint.isHidden());
  await mount.selectOption('Shelf Mounted');
  assert.ok(await form.locator('#dev-shelf-rack').isVisible());
  await layout.measure(page,'shelf');
  assert.ok(await rackHint.isHidden());
  await mount.selectOption('On A Desk');
  assert.ok(await form.locator('#dev-shelf-rack').isHidden());
  assert.ok(await rackHint.isHidden());
  await mount.selectOption('Under-Desk Mounted');
  await page.evaluate(() => refreshDeviceEditorContext());
  assert.equal(await mount.inputValue(), 'Under-Desk Mounted');
  await form.locator('#dev-deployment').selectOption('virtual');
  assert.equal(await mount.inputValue(), 'Not Applicable');
  assert.ok(await form.locator('#device-form-mounting-options').isHidden());
  await form.locator('#dev-vm-purpose').selectOption('Desktop');
  assert.equal(await form.locator('#dev-vm-purpose option:checked').innerText(), 'Workstation PC');
  await form.locator('#dev-deployment').selectOption('physical');
  assert.equal(await mount.inputValue(), 'Unknown');
  assert.equal(await page.evaluate(() => publicDeviceTypeName('workstation pc')), 'workstation pc (Manually Added)');
  // Existing historical selections remain visible without silently replacing the stored values.
  const historical = await page.evaluate(() => ['Tabletop / Shelf Mounted','Tower / Floor Standing','Mobile','Not Applicable'].map(value=> {
    const select=document.createElement('select');
    select.innerHTML=renderDeviceMountOptions('Server - Physical',value);
    return [select.value,select.selectedOptions[0].textContent,[...select.options].filter(option=>option.textContent==='Floor Standing').length];
  }));
  assert.deepEqual(historical, [
    ['Tabletop / Shelf Mounted','Tabletop / Shelf Mounted',1],
    ['Tower / Floor Standing','Floor Standing',1],
    ['Mobile','Mobile',1],['Not Applicable','Not Applicable',1]
  ]);
  // Check a legitimate rack placement draft, then switch to the simpler printer/scanner choices.
  await type.selectOption({value: 'Switch'});
  await form.locator('#dev-name').fill('Unsaved switch draft');
  await form.locator('#dev-location').selectOption('Office');
  await mount.selectOption({value: 'Rack Mounted'});
  await layout.measure(page,'rack');
  assert.ok(await rackHint.isHidden());
  assert.ok(await form.locator('#dev-rack-range-hint').isVisible());
  assert.match(await form.locator('#dev-rack-range-hint').innerText(),/Select or create a network rack/);
  assert.ok(await form.locator('#rack-room').isVisible());
  assert.ok(await form.locator('#dev-location').isHidden());
  // The approved narrow layout must keep the actual rack controls reachable.
  await page.setViewportSize({width:390,height:844});
  await form.locator('[data-action="create-rack-from-device"]').click();
  assert.equal(await page.locator('#rack-location').inputValue(), 'Office');
  await layout.measure(page,'create');
  await page.locator('form[data-form-action="rack"] [data-action="cancel-rack-from-device"]').click();
  await form.waitFor();
  assert.equal(await form.locator('#dev-name').inputValue(), 'Unsaved switch draft');
  assert.equal(await form.locator('#dev-location').inputValue(), 'Office');
  assert.equal(await type.inputValue(), 'Switch');
  assert.equal(await mount.inputValue(), 'Rack Mounted');
  await page.setViewportSize({width:1440,height:950});
  await type.selectOption({value: 'Printer'});
  assert.equal(await mount.inputValue(), 'Unknown');
  assert.equal(await mount.locator('option[value="Rack Mounted"]').count(),0);
  assert.equal(await form.locator('#dev-rack-id').inputValue(),'');
  assert.ok(await rackHint.isHidden());
  await mount.selectOption('Shelf Mounted');
  await type.selectOption({value: 'Scanner'});
  assert.equal(await mount.inputValue(), 'Shelf Mounted');
  assert.equal(await mount.locator('option[value="Rack Mounted"]').count(),0);
  // Copy a historical directly mounted printer without modifying its source or carrying the rack.
  await page.evaluate(()=>{closeModal(true);const source=appState.devices.find(d=>d.mountType==='Rack Mounted');
    appState.devices.push({...source,id:'historical-printer-576',type:'Printer'});duplicateDevice('historical-printer-576');});
  await form.waitFor();
  assert.equal(await mount.inputValue(),'Unknown');
  assert.equal(await form.locator('#dev-rack-id').inputValue(),'');
  assert.equal(await page.evaluate(()=>getDeviceById('historical-printer-576').mountType),'Rack Mounted');
  await layout.measure(page,'duplicate');
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.deepEqual((await state(page)).devices, before.devices);
  layout.finish();
}

// Check inventory figures, filtering and duplication using the existing six-Device fixture.
// Include historical saved aliases and a custom name in the actual inventory filter.
async function checkDeviceTypeFilterOrdering({page}) {
  await page.evaluate(()=>{
    activeDeviceDetailsTab='inventory';
    switchTab('devices');
  });
  const inventory=page.locator('[data-device-panel="inventory"]');
  const filter=inventory.locator('#device-type-filter');
  await page.locator('#inventory-view-selector').waitFor();
  await filter.locator('option').first().waitFor({state:'attached'});
  const names=inventory.locator('button.device-name');
  const options=await filter.locator('option').evaluateAll(items=>items.map(option=>[option.value,option.text]));
  assert.deepEqual(options[0],['','All Types']);
  const displayed=options.slice(1).map(([,name])=>name);
  assert.deepEqual(displayed,[...displayed].sort((a,b)=>a.localeCompare(b,'en-GB',{sensitivity:'base'})));
  const trigger=inventory.locator('#device-type-filter + .caffoot-select-host .caffoot-search-trigger');
  const popup=page.locator('.caffoot-search-popup:not([hidden])');
  const search=popup.getByRole('searchbox');
  const viewportPosition=()=>page.evaluate(()=>({x:scrollX,y:scrollY}));
  const openPicker=async()=>{
    // Complete toolbar scrolling before opening the fixed popup, which closes on scroll.
    await trigger.evaluate(button=>{
      button.scrollIntoView({block:'nearest',behavior:'instant'});
      button.focus({preventScroll:true});
    });
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const before=await viewportPosition();
    await page.keyboard.press('Enter');
    await search.waitFor();
    assert.ok(await search.evaluate(input=>input===document.activeElement),'Picker search receives focus');
    return before;
  };

  await openPicker();
  await search.press('ArrowDown');
  assert.ok(await popup.getByRole('option').first().evaluate(option=>option===document.activeElement));
  await page.keyboard.press('Escape');
  await popup.waitFor({state:'hidden'});
  assert.ok(await trigger.evaluate(button=>button===document.activeElement));
  const beforeScroll=await openPicker();
  await page.evaluate(()=>scrollTo({top:scrollY>0?0:64,behavior:'instant'}));
  await popup.waitFor({state:'hidden'});
  assert.notEqual((await viewportPosition()).y,beforeScroll.y,'Deliberate page scrolling dismisses the picker');
  assert.equal(await filter.inputValue(),'');

  for(const [key,label,matching] of [
    ['Desktop','Workstation PC',['Reception-PC']],
    ['Server - Virtual','Virtual Machine',['App-VM-01']],
    ['Server','Server (Manually Added)',['Fictional Historical Server']],
    ['Zebra Device','Zebra Device',['Fictional Zebra']]
  ]){
    assert.deepEqual(options.find(([value])=>value===key),[key,label]);
    const before=await openPicker();
    await search.fill(label);
    assert.equal(await popup.getByRole('option').first().textContent(),label);
    assert.deepEqual(await viewportPosition(),before,'Search focus must not move the viewport');
    await search.press('Enter');
    await page.waitForFunction(expected=>JSON.stringify([...document.querySelectorAll('[data-device-panel="inventory"] button.device-name')].map(button=>button.textContent))===JSON.stringify(expected),matching);
    assert.deepEqual(await names.allTextContents(),matching);
    assert.equal(await filter.inputValue(),key);
  }
  await filter.selectOption('');
  await page.waitForFunction(()=>document.querySelectorAll('[data-device-panel="inventory"] button.device-name').length===8);
  assert.equal(await names.count(),8);
}

async function prepareDeviceTypeFilter({python,tmp}) {
  python(`import sqlite3, sys
from pathlib import Path
from backend.inventory import reconstruct_inventory, stage_inventory
with sqlite3.connect(Path(sys.argv[1]) / 'inventory.sqlite3') as db:
 state = reconstruct_inventory(db)
 for record_id, name, type_name in [('type-legacy','Fictional Historical Server','Server'),
                                    ('type-custom','Fictional Zebra','Zebra Device')]:
  state['deviceTypes'].append(type_name)
  state['devices'].append(dict(id=record_id,name=name,type=type_name,location='Office'))
 stage_inventory(db,state)`,[tmp]);
}

async function checkDeviceChartCounts({page}) {
  await page.evaluate(() => {
    activeDeviceDetailsTab = 'overview';
    deviceIntelligenceTab = 'overview';
    switchTab('devices');
  });
  const chart = page.locator('.intelligence-chart-row');
  const expectChart = async (selector, name) => {
    const button=chart.and(page.locator(selector)).and(page.getByRole('button',{name,exact:true}));
    await button.waitFor();
    assert.equal(await button.count(),1);
  };
  await expectChart('[data-kind="type"][data-value="Switch"]', 'Switch: 1 device');
  await expectChart('[data-kind="location"][data-value="Server Room"]', 'Server Room: 4 devices');
  await page.getByRole('tab', {name:'Hardware', exact:true}).click();
  await expectChart('[data-field="mountType"][data-value="Rack Mounted"]', 'View 3 devices for Rack Mounted');
  await expectChart('[data-field="mountType"][data-value="Not Applicable"]', 'View 1 device for Not Applicable');
  await page.getByRole('tab', {name:'Operating Systems', exact:true}).click();
  await expectChart('[data-os="Not Recorded"]', 'View 6 devices for Not Recorded');
  await page.getByRole('tab', {name:'Software & Services', exact:true}).click();
  await expectChart('[data-kind="service"][data-value="serverService_Hypervisor"]', 'View 1 device for Hypervisor');
  console.log('Device chart counts: singular and plural accessible names across Overview, Hardware, Operating Systems and Software & Services.');
}

async function checkLateDeviceOpening({page}){
  const before=await state(page);
  const open=async()=>{await page.evaluate(()=>{switchTab('devices');openDeviceDetailView('visual-device-4');});};
  const edit=page.locator('[data-action="edit-device-from-details"]');
  const waitCount=async(actions,count)=>{
    for(let attempt=0;actions.length<count&&attempt<100;attempt++)await page.waitForTimeout(50);
    assert.equal(actions.length,count);
  };
  for(const mode of ['unrelated','same','failure']){
    await open();
    let release,started,settled;const held=new Promise(r=>release=r),seen=new Promise(r=>started=r),done=new Promise(r=>settled=r);
    const actions=[],issued=[],cancelled=[];
    await page.route('**/api/devices/edit/*',async route=>{
      const action=route.request().url().split('/').pop();actions.push(action);
      if(action==='start'){
        const response=mode==='failure'&&actions.length===1?null:await route.fetch();
        if(response){assert.equal(response.status(),200);issued.push((await response.json()).reservationId);}
        if(actions.length===1){started();await held;}
        if(response)await route.fulfill({response});else await route.abort('failed');
        if(actions.length===1)settled();
      }else{
        if(action==='cancel')cancelled.push(route.request().postDataJSON().reservationId);
        await route.continue();
      }
    });
    await edit.click();await seen;
    await page.keyboard.press('Escape');await page.locator('#modal-container').waitFor({state:'hidden'});
    if(mode==='same'){await open();await edit.click();}
    else{
      await page.evaluate(()=>openDeviceModal());
      await page.locator('#dev-name').fill('Fictional New Editor');
      await page.locator('#dev-name').focus();
    }
    release();await done;
    if(mode==='same'){
      await page.locator('#device-editor-form').waitFor();
      assert.equal(await page.locator('#dev-name').inputValue(),'Reception-PC');
      await waitCount(actions,3);
      assert.deepEqual(actions,['start','cancel','start']);
      assert.notEqual(issued[0],issued[1]);
      assert.deepEqual(cancelled,[issued[0]]);
    }else{
      await waitCount(actions,mode==='failure'?1:2);
      assert.equal(await page.locator('#dev-name').inputValue(),'Fictional New Editor');
      assert.equal(await page.evaluate(()=>document.activeElement.id),'dev-name');
      assert.deepEqual(actions,mode==='failure'?['start']:['start','cancel']);
      assert.deepEqual(cancelled,issued);
    }
    await page.evaluate(()=>closeModal(true));
    await page.locator('#modal-container').waitFor({state:'hidden'});
    if(mode==='same'){
      await waitCount(actions,4);
      assert.deepEqual(actions,['start','cancel','start','cancel']);
      assert.deepEqual(cancelled,issued);
    }
    await page.unroute('**/api/devices/edit/*');
    assert.deepEqual((await state(page)).devices,before.devices);
  }
}

async function checkReservationOwnership(session){
  const {page,context,browser,address,credentials,mfaCode,python,tmp}=session;
  const second=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
  try{
    const signed=await second.request.post(address+'/api/login',{headers:{Origin:address},data:{
      username:credentials.username,password:credentials.password,mfa_code:mfaCode(credentials.secret)}});
    assert.equal(signed.status(),200,await signed.text());
    const other=await second.newPage();await other.goto(address+'/inventory');await other.locator('#app[aria-busy="false"]').waitFor();
    await other.evaluate(()=>caffootSetTheme('dark'));
    const id='visual-device-4',original=(await state(page)).devices.find(d=>d.id===id);
    const request=async(ctx,route,data,status=200)=>{
      const auth=await (await ctx.request.get(address+'/api/session')).json();
      const r=await ctx.request.post(address+route,{headers:{Origin:address,'X-CSRF-Token':auth.csrf_token},data});
      assert.equal(r.status(),status,await r.text());return r.json();
    };
    const start='/api/devices/edit/start',cancel='/api/devices/edit/cancel',save='/api/devices/edit/save',remove='/api/devices/delete';
    const rows=()=>JSON.parse(python("import sqlite3,json,sys; db=sqlite3.connect(sys.argv[1]); print(json.dumps(db.execute('SELECT * FROM device_edit_reservations ORDER BY device_id').fetchall()))",[require('node:path').join(tmp,'inventory.sqlite3')]));
    const a=await request(context,start,{deviceId:id,reservationVersion:1});
    const b=await request(second,start,{deviceId:id,reservationVersion:1});
    assert.notEqual(a.reservationId,b.reservationId);assert.equal(a.revision,b.revision);
    const held=rows(),persistedBefore=(await state(page)).devices;
    assert.ok(!JSON.stringify(held).includes(b.reservationId));
    for(const legacy of [{deviceId:id},{deviceId:id,reservationVersion:true},{deviceId:id,reservationVersion:2}])
      await request(context,start,legacy,400);
    await request(context,cancel,{deviceId:id},400);
    await request(context,save,{deviceId:id,revision:a.revision,record:original},400);
    await request(context,remove,{deviceId:id,revision:a.revision},400);
    const firstAuth=await (await context.request.get(address+'/api/session')).json();
    const firstHeaders={Origin:address,'X-CSRF-Token':firstAuth.csrf_token,'Content-Type':'application/json'};
    for(const [route,data] of [[start,JSON.stringify({deviceId:id,reservationVersion:1}).replace('}',',"reservationVersion":1}')],
      [cancel,JSON.stringify({deviceId:id,reservationId:a.reservationId}).replace('}',',"reservationId":"0"}')]]){
      const rejected=await context.request.post(address+route,{headers:firstHeaders,data});assert.equal(rejected.status(),400);
    }
    for(const [route,data] of [[start,{deviceId:id,reservationVersion:1}],[cancel,{deviceId:id,reservationId:a.reservationId}],
        [save,{deviceId:id,revision:a.revision,reservationId:a.reservationId,record:original}],
        [remove,{deviceId:id,revision:a.revision,reservationId:a.reservationId}]]){
      for(const bad of [{...firstHeaders,Origin:'https://invalid.example'},{...firstHeaders,'X-CSRF-Token':'invalid'}]){
        const rejected=await context.request.post(address+route,{headers:bad,data});assert.equal(rejected.status(),403);
      }
    }
    assert.deepEqual(rows(),held);
    // Even the current identity from the current authenticated session is not a
    // grant for a different Device. No row or saved record can be changed.
    const wrongDevice=persistedBefore.find(d=>d.id!==id);
    const wrongRevision=(await state(page)).deviceRevisions[wrongDevice.id];
    assert.deepEqual(await request(second,cancel,{deviceId:wrongDevice.id,reservationId:b.reservationId}),{status:'not_current'});
    assert.equal((await request(second,save,{deviceId:wrongDevice.id,revision:wrongRevision,
      reservationId:b.reservationId,record:wrongDevice},409)).code,'stale_device_reservation');
    assert.equal((await request(second,remove,{deviceId:wrongDevice.id,revision:wrongRevision,reservationId:b.reservationId},409)).code,'stale_device_reservation');
    assert.deepEqual(rows(),held);assert.deepEqual((await state(page)).devices,persistedBefore);
    for(const [ctx,grant] of [[context,a],[context,b],[second,a]]){
      assert.deepEqual(await request(ctx,cancel,{deviceId:id,reservationId:grant.reservationId}),{status:'not_current'});
      const stale=await request(ctx,save,{deviceId:id,revision:grant.revision,reservationId:grant.reservationId,record:{...original,name:'Stale write'}},409);
      assert.equal(stale.code,'stale_device_reservation');
      assert.equal((await request(ctx,remove,{deviceId:id,revision:grant.revision,reservationId:grant.reservationId},409)).code,'stale_device_reservation');
      assert.deepEqual(rows(),held);
      assert.deepEqual((await state(page)).devices,persistedBefore);
    }
    assert.deepEqual(await request(second,cancel,{deviceId:id,reservationId:b.reservationId}),{status:'released'});
    const open=async(p)=>{
      const response=p.waitForResponse(r=>r.url().endsWith(start)&&r.request().method()==='POST');
      await p.evaluate(id=>{switchTab('devices');openDeviceModal(id);},id);
      const result=await response;assert.equal(result.status(),200);const grant=await result.json();
      await p.locator('#device-editor-form').waitFor();
      return grant;
    };
    // Both cross-browser commit orders are real: response order cannot confer ownership.
    for(const mode of ['commit-first','commit-last']){
      await page.evaluate(id=>{switchTab('devices');openDeviceDetailView(id);},id);
      let release,seen,settled,firstGrant;
      const hold=new Promise(r=>release=r),started=new Promise(r=>seen=r),done=new Promise(r=>settled=r);
      const handler=async route=>{
        let response;
        if(mode==='commit-first'){response=await route.fetch();firstGrant=await response.json();assert.equal(response.status(),200);}
        seen();await hold;
        if(!response){response=await route.fetch();firstGrant=await response.json();assert.equal(response.status(),200);}
        await route.fulfill({response});settled();
      };
      await page.route('**/api/devices/edit/start',handler);
      await page.locator('[data-action="edit-device-from-details"]').click();await started;
      if(mode==='commit-first'){
        await page.evaluate(()=>closeModal(true));
        await page.locator('#modal-container').waitFor({state:'hidden'});
      }
      const otherGrant=await open(other),otherRow=rows();
      if(mode==='commit-first'){
        const late=page.waitForResponse(r=>r.url().endsWith(cancel)&&r.request().method()==='POST');
        release();await done;
        const released=await late;
        assert.equal(released.request().postDataJSON().reservationId,firstGrant.reservationId);
        assert.deepEqual(await released.json(),{status:'not_current'});
        assert.deepEqual(rows(),otherRow);
      }else{
        release();await done;
        await page.locator('#device-editor-form').waitFor();
        assert.equal(await page.locator('#device-editor-form').evaluate(f=>f.editReservation.reservationId),firstGrant.reservationId);
        const latest=rows();assert.notDeepEqual(latest,otherRow);
        assert.deepEqual(await request(second,cancel,{deviceId:id,reservationId:otherGrant.reservationId}),{status:'not_current'});
        assert.deepEqual(rows(),latest);
        const latestCancel=page.waitForResponse(r=>r.url().endsWith(cancel)&&r.request().method()==='POST');
        await page.evaluate(()=>closeModal(true));assert.deepEqual(await (await latestCancel).json(),{status:'released'});
        assert.equal(rows().filter(r=>r[0]===id).length,0);
      }
      await page.unroute('**/api/devices/edit/start',handler);
      const otherCancel=other.waitForResponse(r=>r.url().endsWith(cancel)&&r.request().method()==='POST');
      await other.evaluate(()=>closeModal(true));
      assert.deepEqual(await (await otherCancel).json(),{status:mode==='commit-first'?'released':'not_current'});
    }
    const old=await open(page),current=await open(other);assert.notEqual(old.reservationId,current.reservationId);
    for(const [p,grant] of [[page,old],[other,current]]){
      assert.ok(!JSON.stringify(await state(p)).includes(grant.reservationId));
      assert.equal(await p.evaluate(value=>[localStorage,sessionStorage].some(storage=>JSON.stringify(storage).includes(value)),grant.reservationId),false);
    }
    await page.locator('#dev-name').fill('Obsolete draft');
    await other.locator('#dev-name').fill('Current draft');
    await other.locator('#dev-name').focus();
    const rowBefore=rows();
    const rejected=page.waitForResponse(r=>r.url().endsWith(save)&&r.request().method()==='POST');
    await page.locator('#device-editor-form').evaluate(f=>f.requestSubmit());
    assert.equal((await rejected).status(),409);
    await page.waitForFunction(()=>document.body.textContent.includes('This Device edit is no longer current.'));
    assert.equal(await page.locator('#dev-name').inputValue(),'Obsolete draft');
    assert.deepEqual(rows(),rowBefore);
    assert.equal(await other.locator('#dev-name').inputValue(),'Current draft');
    assert.equal(await other.evaluate(()=>document.activeElement.id),'dev-name');
    const oldCancel=page.waitForResponse(r=>r.url().endsWith(cancel)&&r.request().method()==='POST');
    await page.evaluate(()=>closeModal(true));
    assert.deepEqual(await (await oldCancel).json(),{status:'not_current'});
    assert.deepEqual(rows(),rowBefore);
    const saved=other.waitForResponse(r=>r.url().endsWith(save)&&r.request().method()==='POST');
    await other.locator('#device-editor-form').evaluate(f=>f.requestSubmit());
    const success=await saved;assert.equal(success.status(),200,await success.text());
    assert.equal(success.request().postDataJSON().reservationId,current.reservationId);
    await other.locator('#modal-container').waitFor({state:'hidden'});
    assert.equal((await state(page)).devices.find(d=>d.id===id).name,'Current draft');
    assert.equal(rows().filter(r=>r[0]===id).length,0);
    const restore=await request(second,start,{deviceId:id,reservationVersion:1});
    await request(second,save,{deviceId:id,revision:restore.revision,reservationId:restore.reservationId,record:original});
    assert.deepEqual((await state(page)).devices,persistedBefore);
    // The same parent grant survives an intentional Subnet editor detour.
    const parent=await open(page);
    await page.locator('#dev-name').fill('Retained parent draft');
    await page.evaluate(()=>createSubnetFromDevice());
    await page.locator('form[data-form-action="subnet"]').waitFor();
    assert.equal(rows().filter(r=>r[0]===id).length,1);
    const superseding=await request(second,start,{deviceId:id,reservationVersion:1});
    const latest=rows();
    await page.getByRole('button',{name:'Cancel',exact:true}).click();
    await page.locator('#device-editor-form').waitFor();
    assert.equal(await page.locator('#dev-name').inputValue(),'Retained parent draft');
    assert.equal(await page.locator('#device-editor-form').evaluate(f=>f.editReservation.reservationId),parent.reservationId);
    assert.deepEqual(rows(),latest);
    const oldSave=page.waitForResponse(r=>r.url().endsWith(save)&&r.request().method()==='POST');
    await page.locator('#device-editor-form').evaluate(f=>f.requestSubmit());
    assert.equal((await oldSave).status(),409);
    const detach=page.waitForResponse(r=>r.url().endsWith(cancel)&&r.request().method()==='POST');
    await page.evaluate(()=>closeModal(true));
    assert.deepEqual(await (await detach).json(),{status:'not_current'});
    assert.deepEqual(rows(),latest);
    assert.deepEqual(await request(second,cancel,{deviceId:id,reservationId:superseding.reservationId}),{status:'released'});
  }finally{await second.close();}
}

async function checkReservationRecovery({page,context,address,python,tmp}){
  const id='visual-device-4',original=(await state(page)).devices.find(d=>d.id===id);
  const start='/api/devices/edit/start',save='/api/devices/edit/save',cancel='/api/devices/edit/cancel';
  const rows=()=>JSON.parse(python("import sqlite3,json,sys; db=sqlite3.connect(sys.argv[1]); print(json.dumps(db.execute('SELECT * FROM device_edit_reservations ORDER BY device_id').fetchall()))",[require('node:path').join(tmp,'inventory.sqlite3')]));
  const open=async(deviceId=id)=>{
    const response=page.waitForResponse(r=>r.url().endsWith(start)&&r.request().method()==='POST');
    await page.evaluate(id=>{switchTab('devices');openDeviceModal(id);},deviceId);
    const result=await response;assert.equal(result.status(),200);const grant=await result.json();
    await page.locator('#device-editor-form').waitFor();return grant;
  };
  // A real committed acquisition with a lost reply is not an authority to cancel by account.
  let lost,settled;const acquired=new Promise(r=>settled=r);
  let starts=0,cancels=0;
  await page.route('**/api/devices/edit/*',async route=>{
    const action=route.request().url().split('/').pop();
    if(action==='start'&&++starts===1){
      const response=await route.fetch();assert.equal(response.status(),200);
      lost=await response.json();await route.abort('failed');settled();
    }else{if(action==='cancel')cancels++;await route.continue();}
  });
  await page.evaluate(id=>{switchTab('devices');openDeviceDetailView(id);},id);
  await page.locator('[data-action="edit-device-from-details"]').click();
  await acquired;
  await page.waitForFunction(()=>document.body.textContent.includes('Unable to confirm the edit reservation.'));
  assert.equal(starts,1);assert.equal(cancels,0);assert.equal(rows().filter(r=>r[0]===id).length,1);
  await page.locator('[data-action="edit-device-from-details"]').click();
  await page.locator('#device-editor-form').waitFor();
  const current=await page.locator('#device-editor-form').evaluate(f=>f.editReservation);
  assert.notEqual(current.reservationId,lost.reservationId);assert.equal(starts,2);
  await page.unroute('**/api/devices/edit/*');
  const auth=await (await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':auth.csrf_token};
  const active=rows();
  const oldCancel=await context.request.post(address+cancel,{headers,data:{deviceId:id,reservationId:lost.reservationId}});
  assert.deepEqual(await oldCancel.json(),{status:'not_current'});assert.deepEqual(rows(),active);

  // A successful write whose response is lost is never repeated or silently reacquired.
  let writes=0,done;const committed=new Promise(r=>done=r);
  await page.route('**/api/devices/edit/save',async route=>{
    writes++;const actual=await route.fetch();assert.equal(actual.status(),200,await actual.text());
    await route.abort('failed');done();
  });
  await page.locator('#dev-name').fill('Saved but reply lost');
  await page.locator('#device-editor-form').evaluate(f=>f.requestSubmit());
  await committed;
  await page.waitForFunction(()=>document.body.textContent.includes('The result could not be confirmed'));
  assert.equal(await page.locator('#dev-name').inputValue(),'Saved but reply lost');
  assert.equal((await state(page)).devices.find(d=>d.id===id).name,'Saved but reply lost');
  await page.locator('#device-editor-form').evaluate(f=>f.requestSubmit());
  await page.waitForFunction(()=>document.body.textContent.includes('This Device edit is no longer current.'));
  assert.equal(writes,1);
  await page.unroute('**/api/devices/edit/save');
  const close=page.waitForResponse(r=>r.url().endsWith(cancel)&&r.request().method()==='POST');
  await page.evaluate(()=>closeModal(true));assert.deepEqual(await (await close).json(),{status:'not_current'});
  await open();assert.equal(await page.locator('#dev-name').inputValue(),'Saved but reply lost');
  await page.locator('#dev-name').fill(original.name);
  const saved=page.waitForResponse(r=>r.url().endsWith(save)&&r.request().method()==='POST');
  await page.locator('#device-editor-form').evaluate(f=>f.requestSubmit());
  assert.equal((await saved).status(),200);await page.locator('#modal-container').waitFor({state:'hidden'});

  // Actual nested Rack creation and cancellation retain the exact original parent grant and draft.
  const rackDevice='visual-device-2',parent=await open(rackDevice),parentRow=rows();
  await page.locator('#dev-name').fill('Unsaved switch parent');
  await page.locator('[data-action="create-rack-from-device"]').click();
  await page.locator('#rack-name').fill('Fictional child rack');
  await page.locator('form[data-form-action="rack"]').evaluate(f=>f.requestSubmit());
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-name').inputValue(),'Unsaved switch parent');
  assert.equal(await page.locator('#device-editor-form').evaluate(f=>f.editReservation.reservationId),parent.reservationId);
  assert.deepEqual(rows(),parentRow);
  assert.ok((await state(page)).racks.some(r=>r.name==='Fictional child rack'));
  assert.equal((await state(page)).devices.find(d=>d.id===rackDevice).name,'Core-Switch-01');
  await page.locator('[data-action="create-rack-from-device"]').click();
  await page.locator('form[data-form-action="rack"] [data-action="cancel-rack-from-device"]').click();
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#device-editor-form').evaluate(f=>f.editReservation.reservationId),parent.reservationId);
  assert.deepEqual(rows(),parentRow);
  await page.locator('[data-action="create-rack-from-device"]').click();
  await page.evaluate(()=>switchTab('dashboard'));
  await page.getByRole('button',{name:'Keep Editing',exact:true}).click();
  assert.ok(await page.locator('form[data-form-action="rack"]').isVisible());
  assert.deepEqual(rows(),parentRow);
  await page.evaluate(()=>switchTab('dashboard'));
  const parentCancel=page.waitForResponse(r=>r.url().endsWith(cancel)&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Discard Changes',exact:true}).click();
  assert.deepEqual(await (await parentCancel).json(),{status:'released'});
  await page.locator('#modal-container').waitFor({state:'hidden'});

  // A separately saved child subnet is retained, even if the parent grant naturally expires.
  const subnetParent=await open();
  await page.locator('#dev-name').fill('Unsaved subnet parent');
  await page.evaluate(()=>createSubnetFromDevice());
  await page.locator('#sub-name').fill('Fictional child network');
  await page.locator('#sub-cidr').fill('192.0.2.0/24');
  await page.locator('#sub-purpose').selectOption('LAN');
  await page.locator('#sub-gateway-state').selectOption('none');
  python("import sqlite3,sys; db=sqlite3.connect(sys.argv[1]); db.execute('UPDATE device_edit_reservations SET expires_at=0 WHERE device_id=?',(sys.argv[2],)); db.commit()",[require('node:path').join(tmp,'inventory.sqlite3'),id]);
  await page.getByRole('button',{name:'Save Subnet',exact:true}).click();
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-name').inputValue(),'Unsaved subnet parent');
  assert.equal(await page.locator('#device-editor-form').evaluate(f=>f.editReservation.reservationId),subnetParent.reservationId);
  assert.ok((await state(page)).subnets.some(n=>n.name==='Fictional child network'));
  // The child selected its new subnet; return to the original valid network so the
  // request reaches the reservation guard rather than unrelated address validation.
  await page.locator('#device-form-tab-networking').click();
  await page.locator('#dev-subnet').selectOption('net-1');
  const stale=page.waitForResponse(r=>r.url().endsWith(save)&&r.request().method()==='POST');
  await page.locator('#device-editor-form').evaluate(f=>f.requestSubmit());
  assert.equal((await stale).status(),409);
  assert.equal((await state(page)).devices.find(d=>d.id===id).name,original.name);
  await page.evaluate(()=>closeModal(true));
  // The archived-installation quick edit acquires and consumes its own reservation.
  await page.evaluate(()=>{switchTab('devices');openSoftwareCatalogueEditor();});
  await page.locator('#software-custom-name').fill('Fictional archived installation');
  await page.locator('input[name="software-custom-type"][value="Desktop"]').check();
  await page.evaluate(()=>saveCustomSoftwareEntry());
  const software=(await persisted(page,v=>v.settings.installedSoftware?.some(x=>x.label==='Fictional archived installation'),'software fixture')).settings.installedSoftware.find(x=>x.label==='Fictional archived installation');
  // Archiving an in-use catalogue entry is rightly rejected. Model an earlier
  // installation surviving an archived catalogue entry, using only the disposable fixture.
  await page.evaluate(key=>archiveSoftwareCatalogueEntry(key),software.key);
  await persisted(page,v=>v.settings.installedSoftware.find(x=>x.key===software.key)?.archived,'archived installation');
  python("import sqlite3,json,sys; db=sqlite3.connect(sys.argv[1]); record=json.loads(db.execute('SELECT record_json FROM inventory_devices WHERE id=?',(sys.argv[2],)).fetchone()[0]); record.setdefault('typeDetails',{})[sys.argv[3]]=True; db.execute('UPDATE inventory_devices SET record_json=?,revision=revision+1 WHERE id=?',(json.dumps(record),sys.argv[2])); db.commit()",[require('node:path').join(tmp,'inventory.sqlite3'),id,software.key]);
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(({id,key})=>confirmUninstallOfArchivedSoftware(id,key),{id,key:software.key});
  let releaseQuick,seenQuick;const quickHold=new Promise(r=>releaseQuick=r),quickStarted=new Promise(r=>seenQuick=r);
  let abandonedGrant,quickWrites=0;
  const startHandler=async route=>{
    const actual=await route.fetch();assert.equal(actual.status(),200);abandonedGrant=await actual.json();
    seenQuick();await quickHold;await route.fulfill({response:actual});
  };
  const saveHandler=async route=>{quickWrites++;await route.continue();};
  await page.route('**/api/devices/edit/start',startHandler);
  await page.route('**/api/devices/edit/save',saveHandler);
  await page.getByRole('button',{name:'Mark As Uninstalled',exact:true}).click();await quickStarted;
  await page.evaluate(()=>closeModal(true));await page.evaluate(()=>openDeviceModal());
  await page.locator('#dev-name').fill('Unrelated quick-edit draft');
  await page.locator('#dev-name').focus();
  const quickCancel=page.waitForResponse(r=>r.url().endsWith(cancel)&&r.request().method()==='POST');
  releaseQuick();const cancelled=await quickCancel;
  assert.equal(cancelled.request().postDataJSON().reservationId,abandonedGrant.reservationId);
  assert.deepEqual(await cancelled.json(),{status:'released'});assert.equal(quickWrites,0);
  assert.equal(await page.locator('#dev-name').inputValue(),'Unrelated quick-edit draft');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'dev-name');
  assert.equal((await state(page)).devices.find(d=>d.id===id).typeDetails[software.key],true);
  await page.unroute('**/api/devices/edit/start',startHandler);
  await page.unroute('**/api/devices/edit/save',saveHandler);
  await page.evaluate(()=>closeModal(true));
  await page.evaluate(({id,key})=>confirmUninstallOfArchivedSoftware(id,key),{id,key:software.key});
  const quickStart=page.waitForResponse(r=>r.url().endsWith(start)&&r.request().method()==='POST');
  const quickSave=page.waitForResponse(r=>r.url().endsWith(save)&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Mark As Uninstalled',exact:true}).click();
  const quickGrant=await (await quickStart).json();
  const quickResult=await quickSave;assert.equal(quickResult.status(),200,await quickResult.text());
  assert.equal(quickResult.request().postDataJSON().reservationId,quickGrant.reservationId);
  await persisted(page,v=>v.devices.find(d=>d.id===id).typeDetails[software.key]===false,'quick uninstallation');
  console.log('Owned cancellation, lost start/save, exact child Rack/Subnet parent grant, expiry recovery and archived quick-edit passed.');
}

// A reservation acquired after an intervening save cannot authorise an
// earlier deletion review. The unchanged positive route still deletes.
async function checkDeletionReviewedRevision({page,context,address,python,tmp}){
  const session=await (await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const post=async(path,data)=>{
    const response=await context.request.post(address+path,{headers,data});
    assert.equal(response.status(),200,await response.text());return response.json();
  };
  const start='/api/devices/edit/start',cancel='/api/devices/edit/cancel',remove='/api/devices/delete';
  for(const changed of [true,false]){
    const id='deletion-reviewed-'+changed,original='Fictional Reviewed Device '+changed;
    await post('/api/devices/create',{record:{id,name:original,type:'Desktop',status:'Active',mountType:'On A Desk',location:'Office',primaryIp:'',typeDetails:{}}});
    await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
    await page.evaluate(id=>{switchTab('devices');openDeviceDetailView(id);},id);
    await page.waitForFunction(()=>!document.querySelector('[data-action="delete-device-from-details"]').disabled);
    let starts=0,writes=0,cancels=0,proof,dialogs=0;
    const handler=async route=>{
      starts++;
      if(changed){
        const record=(await state(page)).devices.find(d=>d.id===id);
        const acquired=await post(start,{deviceId:id,reservationVersion:1});
        await post('/api/devices/edit/save',{deviceId:id,reservationId:acquired.reservationId,revision:acquired.revision,record:{...record,name:'Renamed after review'}});
      }
      const response=await route.fetch();assert.equal(response.status(),200,await response.text());
      proof=(await response.json()).reservationId;await route.fulfill({response});
    };
    const deleteHandler=async route=>{writes++;assert.equal(route.request().postDataJSON().reservationId,proof);await route.continue();};
    const cancelHandler=async route=>{cancels++;assert.equal(route.request().postDataJSON().reservationId,proof);await route.continue();};
    const dialogHandler=async dialog=>{dialogs++;assert.match(dialog.message(),new RegExp(original));await dialog.accept();};
    page.on('dialog',dialogHandler);
    await page.route('**'+start,handler);await page.route('**'+remove,deleteHandler);await page.route('**'+cancel,cancelHandler);
    await page.evaluate(id=>deleteDevice(id,document.querySelector('[data-action="delete-device-from-details"]')),id);
    const record=(await state(page)).devices.find(d=>d.id===id);
    assert.equal(starts,1);
    assert.equal(writes,changed?0:1);assert.equal(dialogs,changed?0:1);assert.equal(cancels,changed?1:0);
    if(changed){
      assert.equal(record.name,'Renamed after review');
      assert.match(await page.locator('#toast-message').textContent(),/review the Device again/);
    }else assert.equal(record,undefined);
    const count=python("import sqlite3,sys; db=sqlite3.connect(sys.argv[1]); print(db.execute('SELECT count(*) FROM device_edit_reservations WHERE device_id=?',(sys.argv[2],)).fetchone()[0])",[path.join(tmp,'inventory.sqlite3'),id]);
    assert.equal(Number(count),0);
    page.off('dialog',dialogHandler);await page.unroute('**'+start,handler);await page.unroute('**'+remove,deleteHandler);await page.unroute('**'+cancel,cancelHandler);
    await page.evaluate(()=>closeModal(true));
  }
  console.log('Deletion reviewed revision: intervening saved rename blocks confirmation and write; exact cleanup and unchanged deletion passed.');
}

// Observe a new notification before releasing a held write. The previous
// message remains in the DOM even after its toast disappears.
async function observeHeldCompletionNotification(page){
  await page.evaluate(()=>{
    window.heldCompletionNotification?.observer.disconnect();
    const observation={changed:false};
    observation.observer=new MutationObserver(()=>{observation.changed=true;});
    observation.observer.observe(document.querySelector('#toast-message'),{childList:true,characterData:true,subtree:true});
    window.heldCompletionNotification=observation;
  });
}

async function stopHeldCompletionNotification(page){
  await page.evaluate(()=>window.heldCompletionNotification.observer.disconnect());
}

// A child save may finish after Escape returns to a retained Device draft or
// after a different Device is opened. The older result must not own either.
async function checkChildCompletion({page,context,address,python,tmp}){
  const session=await (await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const post=async(path,data)=>{
    const response=await context.request.post(address+path,{headers,data});
    assert.equal(response.status(),200,await response.text());return response.json();
  };
  const rows=()=>JSON.parse(python("import sqlite3,json,sys; db=sqlite3.connect(sys.argv[1]); print(json.dumps(db.execute('SELECT * FROM device_edit_reservations ORDER BY device_id').fetchall()))",[path.join(tmp,'inventory.sqlite3')]));
  let serial=0;
  for(const kind of ['rack','subnet'])for(const other of [false,true])for(const mode of ['success','precommit','failure','unknown']){
    const id='visual-device-2',target=other?'visual-device-4':id;
    const isRack=kind==='rack',collection=isRack?'racks':'subnets',endpoint=isRack?'/api/inventory/record/save':'/api/ipam/subnets/save';
    const name='Fictional child '+kind+' '+other+' '+mode;
    await page.evaluate(id=>{switchTab('devices');openDeviceModal(id);},id);
    const parent=page.locator('#device-editor-form');
    await parent.waitFor();await page.locator('#dev-name').fill('Original unsaved parent');
    const originalProof=await parent.evaluate(f=>f.editReservation.reservationId);
    const initialRows=rows();
    if(isRack)await page.locator('[data-action="create-rack-from-device"]').click();
    else await page.evaluate(()=>createSubnetFromDevice());
    await page.locator(isRack?'#rack-name':'#sub-name').fill(name);
    if(!isRack){
      await page.locator('#sub-cidr').fill('172.29.'+(50+serial++)+'.0/24');
      await page.locator('#sub-purpose').selectOption('LAN');await page.locator('#sub-gateway-state').selectOption('none');
    }
    let release,seen,childId,requests=0,starts=0,cancels=0;
    const gate=new Promise(r=>release=r),started=new Promise(r=>seen=r);
    const count=request=>{if(request.url().endsWith('/api/devices/edit/start'))starts++;if(request.url().endsWith('/api/devices/edit/cancel'))cancels++;};
    page.on('request',count);
    const handler=async route=>{
      requests++;
      const payload=route.request().postDataJSON(),record=isRack?payload.record:payload.changes.find(c=>c.collection==='subnets').record;
      childId=record.id;
      if(mode==='failure'){
        const conflict={...record,name:'Independent '+name};
        if(isRack)await post(endpoint,{...payload,record:conflict});
        else await post(endpoint,{...payload,changes:payload.changes.map(c=>c.collection==='subnets'?{...c,record:conflict}:c)});
      }
      if(mode==='precommit'){seen();await gate;}
      const response=await route.fetch();assert.equal(response.status(),mode==='failure'?409:200,await response.text());
      if(mode!=='precommit'){seen();await gate;}
      if(mode==='unknown')await route.abort('failed');else await route.fulfill({response});
    };
    await page.route('**'+endpoint,handler);
    if(isRack)await page.locator('form[data-form-action="rack"]').evaluate(f=>f.requestSubmit());
    else await page.getByRole('button',{name:'Save Subnet',exact:true}).click();
    await started;
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Discard Changes',exact:true}).click();
    await parent.waitFor();
    assert.equal(await parent.evaluate(f=>f.editReservation.reservationId),originalProof);
    assert.deepEqual(rows(),initialRows);
    if(other){
      await page.evaluate(()=>closeModal(true));await page.evaluate(id=>openDeviceModal(id),target);
      await parent.waitFor();
    }
    const field=page.locator('#dev-name');
    await field.fill('Newer unsaved '+name);await field.focus();
    const proof=await parent.evaluate(f=>f.editReservation.reservationId),currentRows=rows();
    await parent.evaluate(form=>window.childCompletionParent=form);
    const feedback=await page.locator('[data-device-editor-feedback]').textContent();
    await observeHeldCompletionNotification(page);
    release();
    const expected=mode==='failure'?'changed':mode==='unknown'?'The result could not be confirmed':isRack?'Rack changes saved.':'Subnet changes saved.';
    await page.waitForFunction(expected=>window.heldCompletionNotification.changed&&document.querySelector('#toast-message').textContent.includes(expected),expected);
    await stopHeldCompletionNotification(page);
    assert.equal(await field.inputValue(),'Newer unsaved '+name);
    assert.equal(await page.evaluate(()=>document.activeElement.id),'dev-name');
    assert.ok(await parent.evaluate(form=>form===window.childCompletionParent));
    assert.equal(await parent.evaluate(f=>f.editReservation.reservationId),proof);
    assert.deepEqual(rows(),currentRows);
    assert.equal(await page.locator('[data-device-editor-feedback]').textContent(),feedback);
    assert.equal(requests,1);assert.equal(starts,other?1:0);assert.equal(cancels,other?1:0);
    const observed=mode==='failure'?'Independent '+name:name;
    assert.equal((await state(page))[collection].find(r=>r.id===childId).name,observed);
    assert.equal(await page.evaluate(({collection,childId})=>appState[collection].find(r=>r.id===childId)?.name,{collection,childId}),observed);
    page.off('request',count);await page.unroute('**'+endpoint,handler);
    await page.evaluate(()=>closeModal(true));
    await page.waitForFunction(()=>document.querySelector('#modal-container').classList.contains('hidden'));
    console.log('Held child '+kind+' '+mode+' '+(other?'different Device':'returned parent')+' passed.');
  }
}

// Hold the deletion reply after the server has decided the outcome. A later
// editor and independent inventory read must not belong to the old deletion.
async function checkDeletionCompletion({page,context,address,python,tmp},only=null){
  const session=await (await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const post=async(path,data,status=200)=>{
    const response=await context.request.post(address+path,{headers,data});
    assert.equal(response.status(),status,await response.text());return response.json();
  };
  const rows=()=>JSON.parse(python("import sqlite3,json,sys; db=sqlite3.connect(sys.argv[1]); print(json.dumps(db.execute('SELECT * FROM device_edit_reservations ORDER BY device_id').fetchall()))",[path.join(tmp,'inventory.sqlite3')]));
  const deletePath='**/api/devices/delete',cancelPath='/api/devices/edit/cancel';
  for(const mode of only?[only]:['success','success-before-commit','failure','unknown','unknown-no-read','refresh-failure','unknown-refresh-failure','legacy','cleanup-loss','unknown-cleanup-loss','failure-cleanup-loss']){
    const id='deletion-completion-'+mode,other='visual-device-4';
    const failed=mode.startsWith('failure'),unknown=mode.startsWith('unknown'),readFailure=mode.endsWith('refresh-failure'),noRead=mode==='unknown-no-read',legacy=mode==='legacy',beforeCommit=mode==='success-before-commit',cleanupLoss=mode.endsWith('cleanup-loss');
    await post('/api/devices/create',{record:{id,name:id,type:'Desktop',status:'Active',mountType:'On A Desk',location:'Office',primaryIp:'',typeDetails:{}}});
    await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
    await page.setViewportSize({width:failed||mode==='unknown'?390:1440,height:950});
    await page.evaluate(mode=>caffootSetTheme(mode.startsWith('failure')||mode==='refresh-failure'?'dark':'light'),mode);
    await page.evaluate(({id,legacy})=>{switchTab('devices');if(!legacy)openDeviceDetailView(id);},{id,legacy});
    if(!legacy)await page.waitForFunction(()=>!document.querySelector('[data-action="delete-device-from-details"]').disabled);
    let release,observed;const gate=new Promise(r=>release=r),started=new Promise(r=>observed=r);
    let requests=0,oldProof,successor;
    const handler=async route=>{
      requests++;oldProof=route.request().postDataJSON().reservationId;
      if(failed)successor=await post('/api/devices/edit/start',{deviceId:id,reservationVersion:1});
      if(beforeCommit){observed();await gate;}
      const reply=await route.fetch();assert.equal(reply.status(),failed?409:200,await reply.text());
      if(!beforeCommit){observed();await gate;}
      if(unknown)await route.abort('failed');else await route.fulfill({response:reply});
    };
    let starts=0;
    const countStart=request=>{if(request.url().endsWith('/api/devices/edit/start')&&request.postDataJSON()?.deviceId===id)starts++;};
    page.on('request',countStart);
    await page.route(deletePath,handler);
    let oldCancels=0;
    const cleanupHandler=async route=>{
      if(route.request().postDataJSON().reservationId!==oldProof){await route.continue();return;}
      oldCancels++;
      if(cleanupLoss){const response=await route.fetch();assert.equal(response.status(),200);assert.deepEqual(await response.json(),{status:'not_current'});await route.abort('failed');}
      else await route.continue();
    };
    await page.route('**'+cancelPath,cleanupHandler);
    page.once('dialog',dialog=>dialog.accept());
    // No active template emits the older no-origin action. Exercise its
    // retained function contract separately, not as a live navigation path.
    let operation;
    if(cleanupLoss)operation=page.evaluate(id=>deleteDevice(id,document.querySelector('[data-action="delete-device-from-details"]')),id);
    else if(legacy)await page.evaluate(id=>{void deleteDevice(id);},id);
    else await page.locator('[data-action="delete-device-from-details"]').click();
    await started;
    // Another user can save a change while this browser waits for a reply.
    const record=(await state(page)).devices.find(d=>d.id===other);
    const freshName='Authoritative '+mode;
    const acquired=await post('/api/devices/edit/start',{deviceId:other,reservationVersion:1});
    await post('/api/devices/edit/save',{deviceId:other,reservationId:acquired.reservationId,revision:acquired.revision,record:{...record,name:freshName}});
    if(!legacy)await page.getByRole('button',{name:'Close device details',exact:true}).click();
    await page.evaluate(noRead=>{switchTab('dashboard');switchTab('devices');openDeviceModal(noRead?null:'visual-device-4');},noRead);
    const draft=page.locator('#device-editor-form'),name=page.locator('#dev-name');
    await draft.waitFor();
    if(!noRead)assert.equal(await name.inputValue(),freshName);
    await name.fill('Unrelated unsaved '+mode);await name.focus();
    const currentGrant=await draft.evaluate(f=>f.editReservation?.reservationId||null);
    const currentRows=rows();
    await page.evaluate(()=>{
      window.completionDraft=document.querySelector('#device-editor-form');window.completionPage=document.querySelector('#main-content').firstElementChild;
      window.completionFeedback=window.completionDraft.closest('.device-editor-dialog').querySelector('[data-device-editor-feedback]').textContent;
    });
    const rejected=failed||unknown;
    const refreshed=rejected&&!cleanupLoss?page.waitForResponse(r=>r.url().endsWith(cancelPath)&&r.request().method()==='POST'&&r.request().postDataJSON().reservationId===oldProof):null;
    const failRefresh=route=>route.fulfill({status:503,contentType:'text/html',body:'Unavailable'});
    if(readFailure)await page.route('**/api/inventory/state',failRefresh);
    await observeHeldCompletionNotification(page);
    release();
    if(operation){
      assert.equal(await operation,!rejected);
      const message=await page.locator('#toast-message').textContent();
      assert.ok(rejected?(unknown?message.includes('The result could not be confirmed'):message.includes('no longer current'))&&message.includes('Unable to confirm that the edit reservation was released'):message==='Device deleted.',message);
    }
    if(refreshed)assert.deepEqual(await (await refreshed).json(),{status:'not_current'});
    await page.waitForFunction(({unknown,failed,readFailure,cleanupLoss})=>{
      if(!window.heldCompletionNotification.changed)return false;
      const message=document.querySelector('#toast-message').textContent;
      return unknown?message.includes('The result could not be confirmed')&&(!cleanupLoss||message.includes('Unable to confirm that the edit reservation was released')):failed?message.includes('no longer current')&&(!cleanupLoss||message.includes('Unable to confirm that the edit reservation was released')):readFailure?message.includes('Device deleted. Reload the page'):message==='Device deleted.';
    },{unknown,failed:failed,readFailure,cleanupLoss},{timeout:5000});
    await stopHeldCompletionNotification(page);
    assert.equal(oldCancels,rejected?1:0,'Never cancel a confirmed consumed grant; failed/unknown results release only the original grant');
    assert.equal(requests,1,'No repeated delete');
    assert.equal(starts,1,'No automatic reacquisition');page.off('request',countStart);
    assert.equal(await name.inputValue(),'Unrelated unsaved '+mode);
    assert.equal(await draft.evaluate(f=>f.editReservation?.reservationId||null),currentGrant);
    const view=await page.evaluate(id=>({focus:document.activeElement.id,
      sameDraft:window.completionDraft===document.querySelector('#device-editor-form'),
      samePage:window.completionPage===document.querySelector('#main-content').firstElementChild,
      name:appState.devices.find(d=>d.id==='visual-device-4').name,exists:appState.devices.some(d=>d.id===id)}),id);
    assert.deepEqual(view,{focus:'dev-name',sameDraft:true,samePage:true,name:freshName,exists:failed},
      'Newer authoritative inventory, page, draft and focus must survive');
    assert.deepEqual(rows(),beforeCommit?currentRows.filter(row=>row[0]!==id):currentRows,'Exact old cancellation must leave successor grants intact');
    assert.equal(await name.getAttribute('aria-invalid'),null);
    assert.ok(await page.evaluate(()=>window.completionFeedback===document.querySelector('.device-editor-dialog [data-device-editor-feedback]').textContent));
    const expected=failed?'no longer current':unknown?'The result could not be confirmed':readFailure?'Device deleted. Reload the page':'Device deleted.';
    assert.ok((await page.locator('#toast-message').textContent()).includes(expected),await page.locator('#toast-message').textContent());
    assert.equal(await page.locator('#toast').getAttribute('data-notification-type'),failed||unknown||readFailure?'error':'success');
    await page.unroute(deletePath,handler);await page.unroute('**'+cancelPath,cleanupHandler);
    if(readFailure)await page.unroute('**/api/inventory/state',failRefresh);
    assert.equal((await state(page)).devices.some(d=>d.id===id),failed);
    await page.evaluate(()=>closeModal(true));
    if(successor)assert.deepEqual(await post(cancelPath,{deviceId:id,reservationId:successor.reservationId}),{status:'released'});
    console.log('Held Device deletion '+mode+': authoritative inventory, newer draft, focus and exact cleanup passed.');
  }
}

async function checkRelatedDeviceCompletion({page,context,address,python,tmp},onlyKind=null,onlyMode=null){
  const session=await (await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const post=async(path,data)=>{
    const response=await context.request.post(address+path,{headers,data});
    assert.equal(response.status(),200,await response.text());return response.json();
  };
  const savePath='**/api/devices/edit/save',cancelPath='/api/devices/edit/cancel';
  const rows=()=>JSON.parse(python("import sqlite3,json,sys; db=sqlite3.connect(sys.argv[1]); print(json.dumps(db.execute('SELECT * FROM device_edit_reservations ORDER BY device_id').fetchall()))",[path.join(tmp,'inventory.sqlite3')]));
  const rackId='completion-rack',rack=(await state(page)).racks[0];
  await post('/api/inventory/record/save',{collection:'racks',id:rackId,record:{...rack,id:rackId,name:'Completion Rack',heightU:20}});
  await page.evaluate(()=>{switchTab('devices');openSoftwareCatalogueEditor();});
  await page.locator('#software-custom-name').fill('Completion archived installation');
  await page.locator('input[name="software-custom-type"][value="Desktop"]').check();
  await page.evaluate(()=>saveCustomSoftwareEntry());
  const software=(await persisted(page,v=>v.settings.installedSoftware?.some(x=>x.label==='Completion archived installation'),'software fixture')).settings.installedSoftware.find(x=>x.label==='Completion archived installation');
  await page.evaluate(key=>archiveSoftwareCatalogueEntry(key),software.key);
  await persisted(page,v=>v.settings.installedSoftware.find(x=>x.key===software.key)?.archived,'archived installation');
  for(const kind of onlyKind?[onlyKind]:['placement','quick','editor'])for(const mode of onlyMode?[onlyMode]:['success','failure','unknown','refresh-failure']){
    const id=kind+'-completion-'+mode,isRack=kind==='placement',isQuick=kind==='quick';
    await post('/api/devices/create',{record:{id,name:id,type:isRack?'Switch':'Desktop',status:'Active',mountType:isRack?'Rack Mounted':'On A Desk',location:isRack?rack.location:'Office',primaryIp:'',typeDetails:{},
      ...(isRack?{rackId,face:'front',rackUStart:1,rackUEnd:1,rackUHeight:1}:{})}});
    // This models a historical installation of software archived later, as in
    // the existing reservation recovery fixture; no production data is used.
    if(isQuick)python("import sqlite3,json,sys; db=sqlite3.connect(sys.argv[1]); record=json.loads(db.execute('SELECT record_json FROM inventory_devices WHERE id=?',(sys.argv[2],)).fetchone()[0]); record.setdefault('typeDetails',{})[sys.argv[3]]=True; db.execute('UPDATE inventory_devices SET record_json=?,revision=revision+1 WHERE id=?',(json.dumps(record),sys.argv[2])); db.commit()",[path.join(tmp,'inventory.sqlite3'),id,software.key]);
    await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
    await page.setViewportSize({width:mode==='failure'||mode==='unknown'?390:1440,height:950});
    await page.evaluate(mode=>caffootSetTheme(mode==='failure'||mode==='refresh-failure'?'dark':'light'),mode);
    let release,observed;const gate=new Promise(r=>release=r),started=new Promise(r=>observed=r);
    let writes=0,proof,successor;
    const handler=async route=>{
      writes++;proof=route.request().postDataJSON().reservationId;
      if(mode==='failure')successor=await post('/api/devices/edit/start',{deviceId:id,reservationVersion:1,section:isRack?'Racks':'Devices'});
      const reply=await route.fetch();assert.equal(reply.status(),mode==='failure'?409:200,await reply.text());
      observed();await gate;
      if(mode==='unknown')await route.abort('failed');else await route.fulfill({response:reply});
    };
    let starts=0;
    const countStart=request=>{if(request.url().endsWith('/api/devices/edit/start')&&request.postDataJSON()?.deviceId===id)starts++;};
    page.on('request',countStart);
    await page.route(savePath,handler);
    if(isRack){
      await page.evaluate(rackId=>{switchTab('racks');activeRackSection='inventory';isRackDetailOpen=true;selectedRackId=rackId;activeRackTab='view';activeRackFace='front';renderContent();openRackSlotPlacementDialog(rackId,3);},rackId);
      await page.locator('#assign-device-id').selectOption(id);
      await page.locator('#assign-u-start').selectOption('3');
      await page.locator('#rack-placement-form [type="submit"]').click();
    }else if(isQuick){
      await page.evaluate(({id,key})=>{switchTab('devices');confirmUninstallOfArchivedSoftware(id,key);},{id,key:software.key});
      await page.getByRole('button',{name:'Mark As Uninstalled',exact:true}).click();
    }else{
      await page.evaluate(id=>{switchTab('devices');openDeviceModal(id);},id);
      await page.locator('#dev-name').fill('Completed '+id);
      await page.locator('#device-editor-form').evaluate(form=>form.requestSubmit());
    }
    await started;
    // Deliberately use Add Device: it does not read the inventory again.
    // The completion itself must reconcile a lost committed reply.
    await page.locator('#modal-container:not(.hidden) [data-action="close-modal"]').first().click();
    if(await page.getByRole('button',{name:'Discard Changes',exact:true}).isVisible())await page.getByRole('button',{name:'Discard Changes',exact:true}).click();
    await page.locator('#modal-container').waitFor({state:'hidden'});
    await page.evaluate(()=>{switchTab('devices');openDeviceModal();});
    const name=page.locator('#dev-name');await name.fill('Unrelated '+kind+' '+mode);await name.focus();
    await page.evaluate(()=>{
      window.completionDraft=document.querySelector('#device-editor-form');window.completionPage=document.querySelector('#main-content').firstElementChild;
      window.completionFeedback=window.completionDraft.closest('.device-editor-dialog').querySelector('[data-device-editor-feedback]').textContent;
    });
    const currentRows=rows();
    const failRefresh=route=>route.fulfill({status:503,contentType:'text/html',body:'Unavailable'});
    if(mode==='refresh-failure')await page.route('**/api/inventory/state',failRefresh);
    const settled=(isRack||isQuick)&&(mode==='failure'||mode==='unknown')?page.waitForResponse(r=>r.url().endsWith(cancelPath)&&r.request().postDataJSON().reservationId===proof):null;
    await observeHeldCompletionNotification(page);
    release();
    if(settled)assert.deepEqual(await (await settled).json(),{status:'not_current'});
    const expected=mode==='success'?(isRack?'Rack placement saved.':isQuick?'Software marked as uninstalled in inventory.':'Device saved.'):
      mode==='refresh-failure'?(isRack?'Rack placement saved. Unable to refresh':isQuick?'Software marked as uninstalled. Reload':'Device saved. Unable to refresh'):
      mode==='unknown'?'The result could not be confirmed':'no longer current';
    await page.waitForFunction(expected=>window.heldCompletionNotification.changed&&document.querySelector('#toast-message').textContent.includes(expected),expected,{timeout:5000});
    await stopHeldCompletionNotification(page);
    assert.equal(await page.locator('#toast').getAttribute('data-notification-type'),mode==='success'?'success':'error');
    assert.equal(writes,1);
    assert.equal(starts,1,'No automatic reacquisition');page.off('request',countStart);
    const view=await page.evaluate(({id,key,isRack,isQuick})=>({focus:document.activeElement.id,
        sameDraft:window.completionDraft===document.querySelector('#device-editor-form'),samePage:window.completionPage===document.querySelector('#main-content').firstElementChild,
        saved:isRack?appState.devices.find(d=>d.id===id).rackUStart===3:isQuick?appState.devices.find(d=>d.id===id).typeDetails[key]===false:appState.devices.find(d=>d.id===id).name==='Completed '+id
    }),{id,key:software.key,isRack,isQuick});
    assert.deepEqual(view,{focus:'dev-name',sameDraft:true,samePage:true,saved:mode!=='failure'});
    assert.equal(await name.inputValue(),'Unrelated '+kind+' '+mode);
    assert.equal(await name.getAttribute('aria-invalid'),null);
    assert.ok(await page.evaluate(()=>window.completionFeedback===document.querySelector('.device-editor-dialog [data-device-editor-feedback]').textContent));
    assert.deepEqual(rows(),currentRows);
    await page.unroute(savePath,handler);
    if(mode==='refresh-failure')await page.unroute('**/api/inventory/state',failRefresh);
    const saved=(await state(page)).devices.find(d=>d.id===id);
    assert.equal(isRack?saved.rackUStart===3:isQuick?saved.typeDetails[software.key]===false:saved.name==='Completed '+id,mode!=='failure');
    await page.evaluate(()=>closeModal(true));
    if(successor)assert.deepEqual(await post(cancelPath,{deviceId:id,reservationId:successor.reservationId,section:isRack?'Racks':'Devices'}),{status:'released'});
    if(isRack){
      const grant=await post('/api/devices/edit/start',{deviceId:id,reservationVersion:1,section:'Racks'});
      await post('/api/devices/edit/save',{deviceId:id,reservationId:grant.reservationId,revision:grant.revision,section:'Racks',record:{...saved,rackUStart:10+2*['success','failure','unknown','refresh-failure'].indexOf(mode),rackUEnd:10+2*['success','failure','unknown','refresh-failure'].indexOf(mode)}});
    }
    console.log('Held '+kind+' '+mode+': current view, inventory, focus and exact cleanup passed.');
  }
}

async function checkInventoryAndDuplication({page,context,address}) {
  await checkLateDeviceOpening({page});
  // Exercise the real optional supplier controls with their required feature enabled.
  const session=await (await context.request.get(address+'/api/session')).json();
  const featureSettings=await context.request.get(address+'/api/settings/features');
  assert.equal(featureSettings.status(),200,await featureSettings.text());
  const original=(await featureSettings.json()).features.suppliers;
  assert.equal(typeof original,'boolean');
  const setSuppliers=async enabled=>{
    const response=await context.request.post(address+'/api/settings/features',{
      headers:{Origin:address,'X-CSRF-Token':session.csrf_token},
      data:{feature:'suppliers',enabled,...(!enabled?{confirmDisable:true}:{})}
    });
    assert.equal(response.status(),200,await response.text());
  };
  if(!original){
    await setSuppliers(true);
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
  }
  const before = await state(page);
  await page.evaluate(() => {activeDeviceDetailsTab = 'overview'; deviceIntelligenceTab = 'overview'; switchTab('devices');});
  assert.ok(await page.getByRole('tablist', {name: 'Device Sections'}).isVisible());
  assert.equal(await page.locator('.device-tabs [aria-selected="true"]').count(), 1);
  assert.equal(await page.locator('#main-content .footer').count(), 0);
  for (const [label, count] of [['Total Devices', '6'], ['With Primary IP', '5']]) {
    const metric = page.locator('.intelligence-metric').filter({has: page.getByText(label, {exact: true})});
    assert.equal(await metric.locator('.metric-number').innerText(), count);
  }
  const workstation = page.locator('[data-action="device-intelligence-drilldown"][data-kind="type"][data-value="Desktop"]');
  assert.match(await workstation.innerText(), /Workstation PC/);
  await workstation.click();
  await page.locator('#inventory-view-selector').waitFor();
  assert.deepEqual(await page.locator('[data-device-panel="inventory"] button.device-name').allTextContents(), ['Reception-PC']);
  await page.locator('[data-device-panel="inventory"] [data-action="clear-device-filters"]').click();
  await page.evaluate(() => {activeDeviceDetailsTab = 'overview'; deviceIntelligenceTab = 'overview'; switchTab('devices');});
  await page.getByRole('tab', {name: 'Data Quality', exact: true}).click();
  const missing = page.locator('[data-action="device-intelligence-drilldown"][data-kind="missing"][data-value="ip"]');
  // #291 excludes the retired legacy record; active reason drill-downs are covered separately.
  assert.equal(await missing.locator('.quality-number').innerText(), '0');
  await missing.click();
  await page.locator('#inventory-view-selector').waitFor();
  const inventory = page.locator('[data-device-panel="inventory"]');
  const names = inventory.locator('button.device-name');
  assert.deepEqual(await names.allTextContents(), []);
  await inventory.locator('.device-toolbar-head [data-action="clear-device-filters"]').click();
  await inventory.locator('#device-search').fill('Workstation PC');
  assert.deepEqual(await names.allTextContents(), ['Reception-PC']);
  await inventory.locator('#device-search').fill('WS-0920');
  assert.deepEqual(await names.allTextContents(), ['Reception-PC']);
  await inventory.locator('[data-action="clear-device-filters"]').click();
  await inventory.locator('#device-status-filter').selectOption('Maintenance');
  assert.deepEqual(await names.allTextContents(), ['Storage-01']);
  await inventory.locator('[data-action="clear-device-filters"]').click();
  await inventory.locator('#device-type-filter').selectOption('Server - Physical');
  // The result actions must fit without hiding the independently scrollable inventory table.
  for(const theme of ['light','dark']){
    await page.evaluate(value=>caffootSetTheme(value),theme);
    for(const width of [1440,390,320]){
      await page.setViewportSize({width,height:width===1440?950:844});
      const geometry=await inventory.locator('.device-results-head > .result-actions').evaluate(el=>{
        const bounds=el.getBoundingClientRect(),table=el.closest('[data-device-panel="inventory"]').querySelector('.device-table-scroll');
        return {documentWidth:document.documentElement.scrollWidth,viewport:innerWidth,
          fits:[...el.children].every(child=>{const b=child.getBoundingClientRect();return b.left>=bounds.left-1&&b.right<=bounds.right+1&&b.right<=innerWidth+1;}),
          tableWidth:table.clientWidth,tableScrollWidth:table.scrollWidth,wrap:getComputedStyle(el).flexWrap};
      });
      const diagnostic=JSON.stringify({width,theme,geometry});
      assert.ok(geometry.documentWidth<=width+1&&geometry.fits,diagnostic);
      assert.equal(geometry.wrap,width<=360?'wrap':'nowrap',diagnostic);
      if(width===320)assert.ok(geometry.tableScrollWidth>geometry.tableWidth,diagnostic);
      assert.ok(await inventory.locator('#assign-device-supplier').isDisabled());
      if(width===320){
        await inventory.locator('#device-sort').selectOption('name-asc');
        assert.deepEqual(await names.allTextContents(),['Hypervisor-01','Legacy-Test-01']);
        await inventory.locator('#device-sort').selectOption('name-desc');
        assert.deepEqual(await names.allTextContents(),['Legacy-Test-01','Hypervisor-01']);
        await names.first().click();
        await page.getByRole('tablist',{name:'Device detail sections'}).waitFor();
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        await page.getByRole('button',{name:'Close device details',exact:true}).click();
        await page.locator('#modal-container').waitFor({state:'hidden'});
      }
    }
  }
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(()=>caffootSetTheme('light'));
  await inventory.locator('#device-sort').selectOption('name-asc');
  assert.deepEqual(await names.allTextContents(), ['Hypervisor-01', 'Legacy-Test-01']);
  await inventory.locator('#device-sort').selectOption('name-desc');
  assert.deepEqual(await names.allTextContents(), ['Legacy-Test-01', 'Hypervisor-01']);
  await inventory.locator('[data-action="clear-device-filters"]').click();
  await inventory.locator('button.device-name[data-id="visual-device-4"]').click();
  await page.locator('[data-action="duplicate-device-from-details"]').click();
  await page.getByRole('button',{name:'Single Device',exact:true}).click();
  const form = page.locator('#device-editor-form');
  await form.waitFor();
  // A copy starts with a new identity, retaining the source classification and location.
  assert.equal(await form.getAttribute('data-duplicate-source-id'), 'visual-device-4');
  for (const field of ['name', 'serial', 'ip']) assert.equal(await form.locator('#dev-' + field).inputValue(), '');
  assert.equal(await form.locator('#dev-type').inputValue(), 'Desktop');
  // Retired mounting remains on the source; a new copy uses the current default.
  assert.equal(before.devices.find(item => item.id === 'visual-device-4').mountType, 'Desktop');
  assert.equal(await form.locator('#dev-mount-type').inputValue(), 'Unknown');
  assert.equal(await form.locator('#dev-location').inputValue(), 'Office');
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.deepEqual((await state(page)).devices, before.devices);
  if(!original){
    await setSuppliers(false);
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
  }
}

// Shared storage controls preserve legacy values and detached draft changes.
// The moved editor retains its existing theme palette; inspect the actual painted row.
async function checkServerQuickAddContrast({page}) {
  const source=process.env.CAFFOOT_AXE_SOURCE;
  assert.ok(source,'Use the existing axe-core test tool for the affected quick-add contrast check');
  await page.evaluate(()=>{switchTab('devices');openDeviceModal();});
  await page.locator('#dev-type').selectOption('Server - Physical');
  await page.locator('#device-form-tab-software').click();
  await page.addScriptTag({path:source});
  for(const theme of ['light','dark']){
    await page.evaluate(value=>caffootSetTheme(value),theme);
    for(const width of [1440,390]){
      await page.setViewportSize({width,height:950});
      for(const kind of ['software','services']){
        await page.locator('[data-action="device-inline-quick-open"][data-kind="'+kind+'"]').click();
        const results=await page.evaluate(async()=>{
          const result=await axe.run({include:[['.device-software-quick-row']]},{runOnly:{type:'rule',values:['color-contrast']}});
          return {violations:result.violations,incomplete:result.incomplete};
        });
        assert.deepEqual(results.violations,[],JSON.stringify({theme,width,kind,results}));
        assert.deepEqual(results.incomplete,[],JSON.stringify({theme,width,kind,results}));
        await page.locator('[data-review-create="'+kind+'"] [data-action="device-inline-quick-cancel"]').click();
      }
    }
  }
  await page.setViewportSize({width:1440,height:950});await page.evaluate(()=>caffootSetTheme('light'));
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
}

// Catalogue actions and specifications are now on separate tabs. Measure both boundaries,
// including wrapped catalogue help and any open quick-add panel.
async function checkHardwareCatalogueBoundary(page, state) {
  const previous=await page.locator('#device-editor-form').getAttribute('data-active-device-tab');
  const details=page.locator('#device-form-panel-hardware #details-section');
  for(const theme of ['light','dark']){
    await page.evaluate(value=>caffootSetTheme(value),theme);
    for(const width of [1440,390,320]){
      await page.setViewportSize({width,height:width<=700?844:950});
      await page.locator('#device-form-tab-general').click();
      const result=await page.locator('.device-equipment').evaluate(section=>{
        const row=section.querySelector(':scope > .device-review-catalogue-actions');
        const button=row?.querySelector('[data-action="hardware-catalog-manage"]');
        const help=row?.querySelector('p');
        const fields=[...section.children].filter(child=>child!==row&&child.getBoundingClientRect().height).at(-1);
        const bounds=element=>element?.getBoundingClientRect();
        const r=bounds(row), b=bounds(button), h=bounds(help), g=bounds(fields);
        const dialog=section.closest('.device-editor-dialog'),body=dialog.querySelector('.device-review-body');
        const footer=dialog.querySelector('.device-review-footer'),f=bounds(footer);
        const contained=box=>!!(r&&box&&box.width>0&&box.height>0&&box.top>=r.top-0.5&&box.bottom<=r.bottom+0.5&&box.left>=r.left-0.5&&box.right<=r.right+0.5);
        return {row:row?.matches('.device-review-catalogue-actions')===true,
          buttonAndHelpContained:contained(b)&&contained(h),
          fieldsVisible:!!(g&&g.width>0&&g.height>0),
          gap:r&&g?r.top-g.bottom:null,
          overflow:body.scrollWidth-body.clientWidth,
          documentOverflow:document.documentElement.scrollWidth-innerWidth,
          footerVisible:f.top>=0&&f.bottom<=innerHeight+1};
      });
      await page.locator('#device-form-tab-hardware').click();
      const hardware=await details.evaluate(section=>{
        const heading=section.parentElement.querySelector(':scope > h3');
        const fields=section.querySelector('#device-detail-fields-panel > .device-review-form-grid');
        const dialog=section.closest('.device-editor-dialog'),body=dialog.querySelector('.device-review-body');
        const footer=dialog.querySelector('.device-review-footer').getBoundingClientRect();
        const g=fields.getBoundingClientRect();
        return {visible:g.width>0&&g.height>0,gap:g.top-heading.getBoundingClientRect().bottom,
          fits:body.scrollWidth<=body.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1&&
            footer.top>=0&&footer.bottom<=innerHeight+1};
      });
      assert.ok(hardware.visible&&hardware.fits&&Math.abs(hardware.gap-(width<=700?12:16))<=0.5,
        JSON.stringify({state,theme,width,hardware}));
      const diagnostic=JSON.stringify({state,theme,width,...result});
      assert.ok(result.row&&result.buttonAndHelpContained&&result.fieldsVisible,diagnostic);
      assert.ok(Number.isFinite(result.gap)&&Math.abs(result.gap-(width<=700?12:16))<=0.5,diagnostic);
      assert.ok(result.overflow<=1&&result.documentOverflow<=1&&result.footerVisible,diagnostic);
    }
  }
  await page.locator('#device-form-tab-'+previous).click();
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(()=>caffootSetTheme('light'));
}

// Check the outer Hardware-to-storage boundary, independently of internal storage gaps.
async function checkStorageBoundary(page, storage, state) {
  for(const theme of ['light','dark']){
    await page.evaluate(value=>caffootSetTheme(value),theme);
    for(const width of [1440,390,320]){
      await page.setViewportSize({width,height:width<=700?844:950});
      const result=await storage.evaluate(root=>{
        const preceding=root.previousElementSibling;
        const dialog=root.closest('.device-editor-dialog');
        const body=dialog.querySelector('.device-review-body');
        const footer=dialog.querySelector('.device-review-footer');
        const rect=root.getBoundingClientRect(), f=footer.getBoundingClientRect();
        return {
          grid:preceding?.matches('.device-review-form-grid')===true,
          gap:preceding?rect.top-preceding.getBoundingClientRect().bottom:null,
          visible:rect.width>0&&rect.height>0,
          overflow:body.scrollWidth-body.clientWidth,
          documentOverflow:document.documentElement.scrollWidth-innerWidth,
          footerVisible:f.top>=0&&f.bottom<=innerHeight+1,
          actions:[...footer.querySelectorAll('button')].filter(button=>!button.hidden&&button.getClientRects().length).map(button=>{
            const b=button.getBoundingClientRect();
            return {height:b.height,fits:b.left>=0&&b.right<=innerWidth+1&&b.top>=f.top-1&&b.bottom<=f.bottom+1};
          })
        };
      });
      const diagnostic=JSON.stringify({state,theme,width,...result});
      assert.ok(result.grid&&result.visible,diagnostic);
      assert.ok(Math.abs(result.gap-(width<=700?12:16))<=0.5,diagnostic);
      assert.ok(result.overflow<=1&&result.documentOverflow<=1&&result.footerVisible,diagnostic);
      assert.ok(result.actions.length>=2&&result.actions.every(action=>action.fits&&(width>700||action.height>=44)),diagnostic);
    }
  }
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(()=>caffootSetTheme('light'));
}

// Measure the rendered separation, including nested fieldsets and their following controls.
async function checkStorageActionGaps(page, storage) {
  for(const theme of ['light','dark']){
    await page.evaluate(value=>caffootSetTheme(value),theme);
    for(const width of [1440,1200,1024,701,700,390]){
      await page.setViewportSize({width,height:950});
      const result=await storage.evaluate(root=>{
        const gaps=[],gap=(a,b)=>gaps.push(b.getBoundingClientRect().top-a.getBoundingClientRect().bottom);
        for(const wrapper of root.querySelectorAll('.device-storage-pool-action,.device-storage-vdev-action,.device-storage-add-vdev'))gap(wrapper.previousElementSibling,wrapper);
        for(const button of root.querySelectorAll('.device-review-panel > .btn'))gap(button.previousElementSibling,button);
        for(const block of root.querySelectorAll('.device-review-panel')){
          const next=block.nextElementSibling;
          if(next?.matches('.device-review-panel,.device-review-field'))gap(block,next);
          if(block.previousElementSibling?.matches('.device-storage-pool-action'))gap(block.previousElementSibling,block);
        }
        const form=root.closest('form');
        return {gaps,overflow:form.scrollWidth-form.clientWidth};
      });
      assert.ok(result.gaps.length>=5);
      assert.ok(result.gaps.every(value=>Math.abs(value-16)<1),JSON.stringify({theme,width,...result}));
      assert.ok(result.overflow<=1,JSON.stringify({theme,width,...result}));
    }
  }
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(()=>caffootSetTheme('light'));
}

async function checkServerSoftwareLayout(page, {hosting = false, virtual = false} = {}) {
  const services=page.locator('#server-services-fields .device-review-checklist [data-device-detail-field]');
  assert.equal(await services.count(),virtual?25:24);
  assert.equal(await services.evaluateAll(nodes=>nodes.some(node=>node.dataset.deviceDetailField==='serverService_Hypervisor')),virtual);
  const expectedTabs = virtual ? ['General', 'Software & Firmware'] : ['General', 'Hardware', 'Software & Firmware'];
  for(const theme of ['light','dark']){
    await page.evaluate(value=>caffootSetTheme(value),theme);
    for(const width of [1440,1200,1199,1024,701,700,390]){
      await page.setViewportSize({width,height:950});
      const dialog = page.locator('.device-editor-dialog');
      // The stable scrollbar gutter is outside the available desktop layout.
      const available = await page.evaluate(()=>document.documentElement.getBoundingClientRect().width);
      const expectedWidth = width<=700?width:Math.min(available-40,width>=1200?1320:1030);
      if (virtual) assert.ok(await dialog.locator('#device-form-tab-hardware').isHidden(), 'VM Hardware tab must be hidden');
      for(const name of expectedTabs){
        const tab=dialog.getByRole('tab',{name,exact:true});
        assert.ok(await tab.isVisible(), name+' must be visible in '+theme+' at '+width+' px');
        await tab.click();
        const dimensions=await dialog.evaluate(element=>{
          const body=element.querySelector('.device-review-body');
          return {width:element.getBoundingClientRect().width,overflow:body.scrollWidth-body.clientWidth};
        });
        assert.ok(Math.abs(dimensions.width-expectedWidth)<2,JSON.stringify({name,width,theme,dimensions}));
        assert.ok(dimensions.overflow<=1,JSON.stringify({name,width,theme,dimensions}));
      }
      if(width===390){
        const software=dialog.getByRole('tab',{name:'Software & Firmware',exact:true});
        await software.focus();
        await page.keyboard.press('End');
        const notes=dialog.getByRole('tab',{name:'Notes',exact:true});
        await page.waitForFunction(()=>{
          const tab=document.getElementById('device-form-tab-notes');
          const bounds=tab.getBoundingClientRect(),strip=tab.parentElement.getBoundingClientRect();
          return tab===document.activeElement && bounds.left>=strip.left-1 && bounds.right<=strip.right+1;
        });
        assert.equal(await notes.getAttribute('aria-selected'),'true');
        await software.click();
      }
      const layout=await page.locator('.device-editor-dialog').evaluate(dialog=>{
        const grid=dialog.querySelector('.device-server-software-grid');
        const cards=[...grid.children].filter(el=>!el.hidden&&!el.classList.contains('hidden'));
        const boxes=cards.map(el=>el.getBoundingClientRect());
        return {width:dialog.getBoundingClientRect().width,columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length,
          align:getComputedStyle(grid).alignItems,gap:getComputedStyle(grid).columnGap,
          overflow:dialog.querySelector('form').scrollWidth-dialog.querySelector('form').clientWidth,
          widths:boxes.map(box=>box.width),heights:boxes.map(box=>box.height),
          fixedFooter:getComputedStyle(dialog.querySelector('.device-review-footer')).flexShrink};
      });
      assert.equal(layout.columns,width<=700?1:hosting||width<1200?2:3,JSON.stringify({width,theme,hosting,layout}));
      assert.equal(layout.align,'start');
      assert.equal(layout.gap,'10px');
      assert.ok(Math.abs(layout.width-expectedWidth)<2,JSON.stringify(layout));
      assert.ok(layout.overflow<=1,JSON.stringify({width,theme,layout}));
      assert.equal(layout.fixedFooter,'0');
      if(width>=1200&&!hosting)assert.ok(Math.max(...layout.widths)-Math.min(...layout.widths)<1);
      for(const kind of ['software','services']){
        const add=page.locator('[data-action="device-inline-quick-open"][data-kind="'+kind+'"]');
        await add.click();
        const editor=page.locator('[data-review-create="'+kind+'"]');
        assert.ok(await editor.locator('[data-review-new-name]').evaluate(el=>el===document.activeElement));
        assert.ok(await page.locator('[data-action="device-inline-quick-open"][data-kind="'+(kind==='software'?'services':'software')+'"]').isDisabled());
        const row=await editor.evaluate(el=>({width:el.getBoundingClientRect().width,grid:el.parentElement.nextElementSibling.getBoundingClientRect().width,
          overflow:el.scrollWidth-el.clientWidth,before:el.parentElement.getBoundingClientRect().bottom<=el.parentElement.nextElementSibling.getBoundingClientRect().top}));
        assert.ok(Math.abs(row.width-row.grid)<1&&row.before&&row.overflow<=1,JSON.stringify({width,theme,kind,row}));
        assert.equal(await page.locator('#review-new-'+kind).count(),1);
        await editor.getByRole('button',{name:'Cancel',exact:true}).click();
        assert.ok(await add.evaluate(el=>el===document.activeElement));
      }
    }
  }
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(()=>caffootSetTheme('light'));
}

async function checkServerSoftwareQuickAdd(session) {
  const {page,context,address}=session;
  // The existing server journey also checks stable shell widths at seven
  // breakpoints. Keep that check; the shared suite measures the approved
  // reference components in both themes, including the 320px viewport.
  const select=id=>id+', '+id+'[data-caffoot-search="true"].caffoot-search-native + .caffoot-select-host > button.caffoot-search-trigger';
  const field={count:1,size:{height:42}};
  const fixture=(panel,extra)=>({
    root:'#modal-content > .device-editor-dialog',required:'#device-form-panel-'+panel,
    role:'administrator Device editor',stable:'device-editor',cap:1320,gutter:0,
    source:'interface/application.js:8540-8599,9015-9045; interface/styles/components.css:408-422,640-740; approved Device references',
    rules:width=>({
      '.device-review-head h2':{count:1,contrast:true,css:{fontWeight:'800',fontSize:width<=700?'20px':'24px',...(width>700?{lineHeight:'27.6px'}:{})}},
      '.device-form-tabs [role="tab"][aria-selected="true"]':{count:1},
      ['#device-form-tab-'+panel+'[aria-selected="true"]']:{count:1},
      '.device-form-tabs [role="tab"]':{...(width<=700?{min:{height:44}}:{})},
      '.device-review-body':{count:1,bounded:true,css:{padding:width<=700?'12px 15px 15px':'12px 25px 22px'}},
      '.device-form-tabs':{count:1,css:{columnGap:width<=700?'2px':'3px',flexWrap:'wrap'}},
      '.device-form-tabs [role="tab"]:not([hidden])':{css:{fontSize:'12px',fontWeight:'700'},readable:true},
      '.device-review-footer button':{css:{fontSize:'13px'}},
      '.device-review-footer':{count:1,css:{gap:'9px',flexShrink:'0',padding:width<=700?'12px 15px':'15px 24px',borderTopWidth:'1px'}},
      '.device-review-footer [type="submit"]':{count:1,text:'Save Device',css:{fontWeight:'700'},...(width<=700?{min:{height:44}}:{})},
      '.device-review-footer [data-action="close-modal"]':{count:1,text:'Cancel',css:{fontWeight:'750'},...(width<=700?{min:{height:44}}:{})},
      ...extra(width)
    })
  });
  const layout=layoutSuite({
    'device-add-general':fixture('general',width=>({
      '#dev-name':field,[select('#dev-type')]:field,[select('#dev-location')]:field,
      '.device-form-tabs [role="tab"]':{count:5,...(width<=700?{min:{height:44}}:{})},
      '#device-form-panel-general .device-review-grid':{count:1,css:{columnGap:'10px',rowGap:'10px'}}
    })),
    'device-server-hardware':fixture('hardware',()=>({
      '#device-storage-controls':{count:1},
      '#device-storage-controls select':{allVisible:true}
    })),
    'device-server-networking':fixture('networking',()=>({
      '#dev-ip':field,[select('#dev-subnet')]:field,'#dev-dhcp-assigned':{count:1}
    })),
    'device-server-notes':fixture('notes',()=>({'#dev-notes':{count:1,min:{height:125}}})),
    'device-server-software':fixture('software',width=>({
      '.device-server-software-grid':{count:1,columns:width<=700?1:3,css:{columnGap:'10px',alignItems:'start'}},
      '[data-action="device-inline-quick-open"][data-kind="software"]':{count:1},
      '[data-action="device-inline-quick-open"][data-kind="services"]':{count:1}
    })),
    'device-vm-general':fixture('general',width=>({
      '#dev-name':field,
      '#virtual-fields':{count:1},
      '#virtual-drive-editor':{count:1,css:{marginTop:'20px'}},
      '#virtual-drive-editor [data-add-virtual-drive]':{count:1,text:'Add Virtual Drive'},
      '#device-form-tab-hardware':{count:0},
      '.device-form-tabs [role="tab"]':{count:4,...(width<=700?{min:{height:44}}:{})}
    })),
    'device-vm-networking':fixture('networking',()=>({
      '#dev-ip':field,[select('#dev-subnet')]:field,'#dev-dhcp-assigned':{count:1}
    })),
    'device-host-software':fixture('software',width=>({
      '.device-server-software-grid':{count:1,columns:width<=700?1:2,css:{columnGap:'10px',alignItems:'start'}},
      '#software-platform':{count:0},
      '[data-action="device-inline-quick-open"][data-kind="software"]':{count:1},
      '[data-action="device-inline-quick-open"][data-kind="services"]':{count:1}
    }))
  });
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>{switchTab('devices');openDeviceModal();});
  assert.equal(await page.locator('#dev-location').inputValue(),'');
  assert.equal(await page.locator('#dev-location option').nth(1).textContent(),'Unknown');
  assert.equal(await page.locator('#dev-location option').first().textContent(),'Select Location…');
  assert.ok(await page.locator('#dev-location').evaluate(field=>field.required && !field.validity.valid));
  await layout.measure(page,'device-add-general');
  await page.locator('#dev-type').selectOption('Server - Physical');
  for (const panel of ['hardware','networking','notes']) {
    await page.locator('#device-form-tab-'+panel).click();
    await layout.measure(page,'device-server-'+panel);
  }
  await page.locator('#device-form-tab-software').click();
  await layout.measure(page,'device-server-software');
  await checkServerSoftwareLayout(page);
  await page.locator('#device-form-tab-general').click();
  assert.equal((await page.locator('.device-editor-dialog').boundingBox()).width,1320);
  await page.locator('#device-hosting-enabled').check();
  await page.locator('#device-form-tab-software').click();
  assert.ok(await page.locator('#software-platform').isHidden());
  await layout.measure(page,'device-host-software');
  await checkServerSoftwareLayout(page,{hosting:true});
  await page.locator('#device-form-tab-general').click();
  await page.locator('#dev-deployment').selectOption('virtual');
  await page.locator('#dev-vm-purpose').selectOption('Server - Virtual');
  await layout.measure(page,'device-vm-general');
  await page.locator('#device-form-tab-networking').click();
  await layout.measure(page,'device-vm-networking');
  await page.locator('#device-form-tab-software').click();
  await checkServerSoftwareLayout(page,{virtual:true});
  await page.locator('#device-form-tab-general').click();
  await page.locator('#dev-vm-purpose').selectOption('Desktop');
  await page.locator('#device-form-tab-software').click();
  assert.equal((await page.locator('.device-editor-dialog').boundingBox()).width,1320);
  assert.equal(await page.locator('.device-server-software-grid').count(),0);
  for(const id of ['visual-device-0','visual-device-1','visual-device-5']){
    await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
    await page.evaluate(id=>{switchTab('devices');openDeviceModal(id);},id);
    await page.locator('#device-form-tab-software').click();
    await checkServerSoftwareLayout(page,{hosting:id==='visual-device-0',virtual:id==='visual-device-1'});
  }
  // Keep catalogue commits separate from Device saves, including retries and manager returns.
  await page.locator('#device-form-tab-general').click();
  await page.locator('#dev-name').fill('Fictional Software Server');
  await page.locator('#device-form-tab-software').click();
  const editor=kind=>page.locator('[data-review-create="'+kind+'"]');
  const open=kind=>page.locator('[data-action="device-inline-quick-open"][data-kind="'+kind+'"]');
  await open('software').click();
  const name=editor('software').locator('[data-review-new-name]');
  const save=editor('software').getByRole('button',{name:'Add & Select',exact:true});
  await save.click();
  assert.match(await editor('software').locator('[data-review-create-error]').innerText(),/Enter a name/);
  await name.fill('  libreOFFICE ');
  assert.match(await editor('software').locator('[data-review-create-error]').innerText(),/already exists/);
  assert.equal(await name.getAttribute('aria-invalid'),'true');
  await name.fill('Fictional Coordinated Monitor');
  assert.equal(await name.getAttribute('aria-invalid'),null);
  const types=editor('software').locator('[data-review-associated-types] input');
  assert.deepEqual(await types.evaluateAll(inputs=>inputs.filter(el=>el.checked).map(el=>el.value)),['Server - Physical']);
  await types.evaluateAll(inputs=>inputs.forEach(el=>el.checked=false));
  await save.click();
  assert.equal(await editor('software').locator('[data-review-create-error]').innerText(),'Choose at least one device type for this software.');
  assert.ok(await types.first().evaluate(control=>control===document.activeElement));
  await editor('software').locator('input[value="Server - Physical"]').check();
  await editor('software').locator('input[value="Server - Virtual"]').check();
  await page.route('**/api/inventory/settings/save',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Fictional unavailable catalogue'})}));
  await save.click();
  await editor('software').locator('[data-review-create-error]').filter({hasText:/^Fictional unavailable catalogue$/}).waitFor();
  assert.equal(await name.inputValue(),'Fictional Coordinated Monitor');
  assert.ok(await editor('software').locator('input[value="Server - Virtual"]').isChecked());
  assert.ok(await open('services').isDisabled());
  await page.unroute('**/api/inventory/settings/save');
  await page.locator('#platform-select').selectOption('__custom__');
  await page.locator('#platform-name').fill('Fictional Linux');
  await page.locator('#platform-name').press('Tab');
  assert.equal(await name.inputValue(),'Fictional Coordinated Monitor');
  assert.ok(await editor('software').locator('input[value="Server - Virtual"]').isChecked());
  assert.ok(await open('services').isDisabled());
  await save.click();
  const monitor=(await persisted(page,s=>s.settings.installedSoftware?.some(i=>i.label==='Fictional Coordinated Monitor'),'Quick software')).settings.installedSoftware.find(i=>i.label==='Fictional Coordinated Monitor');
  const selected=page.locator('[data-device-detail-field="'+monitor.key+'"]');
  assert.ok(await selected.isChecked());assert.ok(await selected.evaluate(el=>el===document.activeElement));
  assert.deepEqual(monitor.deviceTypes,['Server - Physical','Server - Virtual']);
  assert.equal(await page.locator('#dev-name').inputValue(),'Fictional Software Server');
  assert.notEqual((await state(page)).devices.find(d=>d.id==='visual-device-5').name,'Fictional Software Server');
  await open('software').click();await name.fill('Fictional Coordinated Monitor');await save.click();
  assert.match(await editor('software').locator('[data-review-create-error]').innerText(),/already exists/);
  await editor('software').getByRole('button',{name:'Cancel',exact:true}).click();
  await open('services').click();
  assert.equal(await editor('services').locator('[data-review-associated-types]').count(),0);
  await editor('services').getByRole('button',{name:'Add & Select',exact:true}).click();
  assert.match(await editor('services').locator('[data-review-create-error]').innerText(),/Enter a name/);
  await editor('services').locator('[data-review-new-name]').fill('  DNS SERVER ');
  assert.match(await editor('services').locator('[data-review-create-error]').innerText(),/already exists/);
  await editor('services').locator('[data-review-new-name]').fill('Fictional Coordinated Service');
  await editor('services').getByRole('button',{name:'Add & Select',exact:true}).click();
  const service=(await persisted(page,s=>s.settings.serverFunctions?.some(i=>i.label==='Fictional Coordinated Service'),'Quick service')).settings.serverFunctions.find(i=>i.label==='Fictional Coordinated Service');
  assert.ok(await page.locator('[data-device-detail-field="'+service.key+'"]').isChecked());
  await page.locator('.device-software-quick-row').waitFor({state:'hidden'});
  await open('services').click();
  await editor('services').locator('[data-review-new-name]').fill('Fictional Coordinated Service');
  await editor('services').getByRole('button',{name:'Add & Select',exact:true}).click();
  assert.match(await editor('services').locator('[data-review-create-error]').innerText(),/already exists/);
  await editor('services').getByRole('button',{name:'Cancel',exact:true}).click();
  const verifyManagerButtons=async(kind)=>{
    const manager=page.locator('.device-catalogue-manager');
    await manager.waitFor();
    const buttons=manager.locator('button.btn');
    for(const theme of ['light','dark']){
      await page.evaluate(theme=>caffootSetTheme(theme),theme);
      await page.mouse.move(0,0);
      const add=manager.locator('[data-action="add-'+kind+'"]');
      assert.equal(await manager.evaluate(el=>getComputedStyle(el).backgroundColor),
        theme==='light'?'rgb(255, 255, 255)':'rgb(34, 52, 72)');
      assert.ok(await add.evaluate(el=>el.classList.contains('btn-primary')));
      const done=manager.getByRole('button',{name:'Done',exact:true});
      assert.ok(await done.evaluate(el=>el.classList.contains('btn-outline')));
      assert.ok(await manager.locator('[data-action="rename-'+kind+'"]').first().evaluate(el=>el.classList.contains('btn-outline')));
      assert.ok(await manager.locator('[data-action="delete-'+kind+'"]').first().evaluate(el=>el.classList.contains('danger-button')));
      assert.ok(await buttons.evaluateAll(es=>es.every(el=>getComputedStyle(el).boxShadow==='none')));
      assert.equal(await add.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(237, 133, 50)');
      await add.focus();assert.ok(await add.evaluate(el=>el===document.activeElement));
    }
    await page.evaluate(()=>caffootSetTheme('light'));
  };
  await page.locator('#manage-server-services-button').click();
  await verifyManagerButtons('service');
  await page.locator('[data-action="close-modal"]').first().click();
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-name').inputValue(),'Fictional Software Server');
  assert.ok(await page.locator('[data-device-detail-field="'+service.key+'"]').isChecked());
  await page.locator('#manage-installed-software-button').click();
  await verifyManagerButtons('software');
  await page.locator('[data-action="close-modal"]').first().click();
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-name').inputValue(),'Fictional Software Server');
  assert.ok(await page.locator('[data-device-detail-field="'+monitor.key+'"]').isChecked());
  await page.locator('#device-editor-form').evaluate(form=>form.requestSubmit());
  await persisted(page,s=>s.devices.find(d=>d.id==='visual-device-5')?.typeDetails?.[service.key]===true,'Device software/service selection');
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>openDeviceModal('visual-device-5'));await page.locator('#device-form-tab-software').click();
  assert.ok(await page.locator('[data-device-detail-field="'+monitor.key+'"]').isChecked());
  assert.ok(await page.locator('[data-device-detail-field="'+service.key+'"]').isChecked());
  // The same confirmation protects saved choices in both managers, even if
  // the current draft has just unticked them.
  await page.locator('#device-form-tab-general').click();
  await page.locator('#dev-name').fill('Fictional unsaved name');
  await page.locator('#device-form-tab-software').click();
  const archivedInDraft=[];
  for(const [kind,entry,field,button,builtIn,setting,confirm] of [
    ['software',monitor,'#software-name','#manage-installed-software-button','LibreOffice','installedSoftware','software-custom-confirm-remove'],
    ['service',service,'#server-service-manager-name-input','#manage-server-services-button','File Server','serverFunctions','server-service-confirm-archive']
  ]){
    const manager=page.locator('.device-catalogue-manager');
    const selected=page.locator('[data-device-detail-field="'+entry.key+'"]');
    const choice=manager.getByRole('checkbox',{name:entry.label,exact:true});
    await page.locator(button).click();
    const input=manager.locator(field);
    await input.fill(' '+builtIn.toUpperCase()+' ');
    await manager.locator('[data-action="add-'+kind+'"]').click();
    assert.equal(await input.getAttribute('aria-describedby'),'catalogue-manager-name-error');
    assert.ok(await input.evaluate(control=>control===document.activeElement));
    await input.fill('');
    assert.match(await manager.locator('#catalogue-manager-name-error').innerText(),/Enter a/);
    const unused='Fictional unused '+kind;
    await input.fill(unused);
    assert.equal(await input.getAttribute('aria-invalid'),null);
    await manager.locator('[data-action="add-'+kind+'"]').click();
    const remove=manager.getByRole('button',{name:'Remove '+unused,exact:true});
    await remove.waitFor();
    page.once('dialog',dialog=>dialog.accept(builtIn));
    await manager.getByRole('button',{name:'Rename '+unused,exact:true}).click();
    assert.match(await manager.locator('#catalogue-manager-name-error').innerText(),/already exists/);
    await choice.uncheck();
    await manager.getByRole('button',{name:'Remove '+entry.label,exact:true}).click();
    assert.match(await page.locator('#modal-content').innerText(),/Fictional Software Server/);
    await page.locator('[data-action="'+confirm+'"]').click();
    assert.ok(!(await state(page)).settings[setting].find(row=>row.key===entry.key).archived);
    await page.getByRole('button',{name:'Cancel',exact:true}).click();
    assert.equal(await selected.isChecked(),false,kind+' draft selection after Cancel');
    assert.ok(await page.locator(button).evaluate(control=>control===document.activeElement));
    await page.locator(button).click();
    await choice.check();
    const saved=(await state(page)).settings[setting].find(row=>row.label===unused);
    await manager.getByRole('checkbox',{name:unused,exact:true}).check();
    archivedInDraft.push(saved.key);
    await remove.click();
    await page.locator('[data-action="'+confirm+'"]').click();
    await page.locator('#device-editor-form').waitFor();
    assert.ok(await selected.isChecked());
    assert.equal(await page.locator('#dev-name').inputValue(),'Fictional unsaved name');
    assert.equal((await state(page)).devices.find(row=>row.id==='visual-device-5').name,'Fictional Software Server');
    assert.deepEqual((await state(page)).settings[setting].find(row=>row.key===saved.key),{...saved,archived:true});
    await page.locator(button).click();
    assert.equal(await remove.count(),0);
    await input.fill(unused);
    await manager.locator('[data-action="add-'+kind+'"]').click();
    assert.match(await manager.locator('#catalogue-manager-name-error').innerText(),/archived/);
    await manager.getByRole('button',{name:'Done',exact:true}).click();
    await page.getByRole('button',{name:'Discard Changes',exact:true}).click();
    assert.equal(await page.locator('#dev-name').inputValue(),'Fictional unsaved name');
    assert.equal(await page.locator('[data-device-detail-field="'+saved.key+'"]').count(),0);
  }
  const saveServer=async()=>{
    const response=page.waitForResponse(result=>result.url().endsWith('/api/devices/edit/save'));
    await page.locator('#device-editor-form').evaluate(form=>form.requestSubmit());
    return response;
  };
  const savedServer=async()=>(await state(page)).devices.find(device=>device.id==='visual-device-5');
  assert.equal((await saveServer()).status(),200);
  await page.locator('#modal-container').waitFor({state:'hidden'});
  const afterArchive=await savedServer();
  assert.equal(afterArchive.name,'Fictional unsaved name');
  for(const key of archivedInDraft)assert.ok(!afterArchive[key]&&!afterArchive.typeDetails[key]);
  for(const key of [monitor.key,service.key])assert.equal(afterArchive.typeDetails[key],true);
  await page.evaluate(()=>openDeviceModal('visual-device-5'));
  await page.locator('#device-form-tab-software').click();
  await page.locator('[data-review-search="software"]').fill('no matching current item');
  await open('software').click();await name.fill('Fictional Discarded Selection');await save.click();
  await persisted(page,s=>s.settings.installedSoftware?.some(i=>i.label==='Fictional Discarded Selection'),'Catalogue before discard');
  await page.locator('.device-software-quick-row').waitFor({state:'hidden'});
  assert.ok(await open('software').evaluate(el=>el===document.activeElement),await page.evaluate(()=>({active:document.activeElement?.outerHTML,query:document.querySelector('[data-review-search="software"]')?.value})));
  assert.equal(await page.locator('[data-review-search="software"]').inputValue(),'no matching current item');
  await page.locator('.device-editor-dialog [data-action="device-editor-back"]').click();
  await page.getByRole('button',{name:'Discard Changes',exact:true}).click();
  const stored=await state(page);
  const discarded=stored.settings.installedSoftware.find(i=>i.label==='Fictional Discarded Selection');
  assert.ok(discarded);assert.notEqual(stored.devices.find(d=>d.id==='visual-device-5').typeDetails[discarded.key],true);
  // Another tab can archive both choices without changing the Device revision.
  await page.evaluate(()=>openDeviceModal('visual-device-5'));
  await page.locator('#dev-name').fill('Fictional Software Server');
  await page.locator('#device-form-tab-software').click();
  await page.locator('[data-device-detail-field="'+discarded.key+'"]').check();
  await open('services').click();
  await editor('services').locator('[data-review-new-name]').fill('Fictional temporary service');
  await editor('services').getByRole('button',{name:'Add & Select',exact:true}).click();
  await page.locator('.device-software-quick-row').waitFor({state:'hidden'});
  const temporary=(await state(page)).settings.serverFunctions.find(item=>item.label==='Fictional temporary service');
  assert.ok(await page.locator('[data-device-detail-field="'+temporary.key+'"]').isChecked());
  await page.locator('[data-review-search="software"]').fill('Fictional');
  const other=await context.newPage();
  await other.goto(address);
  await other.locator('#app[aria-busy="false"]').waitFor();
  await other.evaluate(()=>switchTab('devices'));
  await other.evaluate(key=>archiveSoftwareCatalogueEntry(key),discarded.key);
  await other.evaluate(key=>archiveServerService(key),temporary.key);
  await other.close();
  const refused=await saveServer();
  assert.equal(refused.status(),409);
  const feedback=page.locator('[data-device-editor-feedback]:visible');
  await feedback.waitFor();
  for(const item of [discarded,temporary]){
    assert.ok((await feedback.innerText()).includes(item.label));
    assert.equal(await page.locator('[data-device-detail-field="'+item.key+'"]').count(),0);
  }
  assert.ok(await feedback.evaluate(control=>control===document.activeElement));
  assert.deepEqual(await savedServer(),afterArchive);
  assert.equal(await page.locator('#dev-name').inputValue(),'Fictional Software Server');
  assert.equal(await page.locator('[data-review-search="software"]').inputValue(),'Fictional');
  const retry=await saveServer();
  assert.equal(retry.status(),200);
  assert.equal(retry.request().postDataJSON().reservationId,refused.request().postDataJSON().reservationId);
  await page.locator('#modal-container').waitFor({state:'hidden'});
  const retried=await savedServer();
  assert.equal(retried.name,'Fictional Software Server');
  for(const key of [discarded.key,temporary.key])assert.ok(!retried[key]&&!retried.typeDetails[key]);
  for(const key of [monitor.key,service.key])assert.equal(retried.typeDetails[key],true);
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>openDeviceModal('visual-device-1'));
  await page.locator('#device-form-tab-software').click();
  for(const [kind,label] of [['software','Fictional VM Agent'],['services','Fictional VM Worker']]){
    await open(kind).click();
    if(kind==='software')assert.deepEqual(await editor(kind).locator('[data-review-associated-types] input').evaluateAll(inputs=>inputs.filter(input=>input.checked).map(input=>input.value)),['Server - Virtual']);
    await editor(kind).locator('[data-review-new-name]').fill(label);
    await editor(kind).getByRole('button',{name:'Add & Select',exact:true}).click();
    await page.locator('.device-software-quick-row').waitFor({state:'hidden'});
  }
  await page.locator('#device-editor-form').evaluate(form=>form.requestSubmit());
  const vm=await persisted(page,s=>s.devices.find(d=>d.id==='visual-device-1')?.typeDetails?.[s.settings.serverFunctions.find(i=>i.label==='Fictional VM Worker')?.key]===true,'VM quick-add selection');
  const vmSoftware=vm.settings.installedSoftware.find(i=>i.label==='Fictional VM Agent');
  const vmService=vm.settings.serverFunctions.find(i=>i.label==='Fictional VM Worker');
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>openDeviceModal('visual-device-1'));await page.locator('#device-form-tab-software').click();
  assert.ok(await page.locator('[data-device-detail-field="'+vmSoftware.key+'"]').isChecked());
  assert.ok(await page.locator('[data-device-detail-field="'+vmService.key+'"]').isChecked());

  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  layout.finish();
}

async function checkStorageControls({page}) {
  const expanded=editorLayout('#device-storage-controls',{
    '#device-storage-additional-0-capacity':{count:1},'#device-storage-vdev-0-0-capacity':{count:1}
  },true);
  const layout=layoutSuite({workstation:expanded,'duplicate-storage':expanded});
  const before = await state(page);
  await page.evaluate(()=>{switchTab('devices');openDeviceModal();});
  await page.locator('#device-editor-form').waitFor();
  await page.locator('#dev-type').selectOption('Server - Physical');
  await page.locator('#device-form-tab-hardware').click();
  const serverStorage=page.locator('#device-storage-controls');
  const boot=serverStorage.locator('[data-device-boot-enabled]');
  assert.equal(await boot.isChecked(),false);
  await checkHardwareCatalogueBoundary(page,'Physical Server — Boot Storage off');
  await checkStorageBoundary(page,serverStorage,'Physical Server — Boot Storage off');
  await boot.check();
  assert.ok(await boot.isChecked());
  await checkStorageBoundary(page,serverStorage,'Physical Server — Boot Storage on');
  await page.evaluate(()=>closeModal(true));
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.evaluate(() => {switchTab('devices'); duplicateDevice('visual-device-0');});
  await page.locator('#device-form-tab-hardware').click();
  const storage = page.locator('#device-storage-controls');
  await storage.getByLabel('New Storage Configuration').selectOption('ZFS');
  await storage.getByRole('button', {name: 'Add Storage', exact: true}).click();
  const poolName = storage.getByLabel('Pool Name', {exact: true});
  await poolName.fill('Fictional Data Pool');
  const vdevs = storage.locator('.device-storage-vdev');
  await vdevs.first().getByLabel('VDEV Layout').selectOption('Mirror');
  await vdevs.first().getByLabel('Number Of Drives').fill('2');
  await vdevs.first().getByLabel('Capacity Per Drive').fill('1');
  await vdevs.first().getByLabel('Capacity Unit').selectOption('TB');
  await vdevs.first().getByLabel('Drive Type').selectOption('HDD');
  await storage.getByRole('button', {name: 'Add VDEV', exact: true}).click();
  assert.equal(await vdevs.count(), 2);
  await storage.getByLabel('New Storage Configuration').selectOption('ZFS');
  await storage.getByRole('button',{name:'Add Storage',exact:true}).click();
  await storage.getByLabel('Pool Name',{exact:true}).last().fill('Fictional Backup Pool');
  for(const method of ['No RAID','Hardware RAID','Other']){
    await storage.getByLabel('New Storage Configuration').selectOption(method);
    await storage.getByRole('button',{name:'Add Storage',exact:true}).click();
  }
  await checkStorageActionGaps(page,storage);
  await storage.getByRole('button',{name:'Remove Pool',exact:true}).last().click();
  while(await storage.getByRole('button',{name:'Remove Storage',exact:true}).count())
    await storage.getByRole('button',{name:'Remove Storage',exact:true}).first().click();

  assert.equal(await poolName.inputValue(), 'Fictional Data Pool');
  assert.equal(await vdevs.first().getByLabel('VDEV Layout').inputValue(), 'Mirror');
  await vdevs.last().getByRole('button', {name: 'Remove VDEV', exact: true}).click();
  assert.equal(await vdevs.count(), 1);
  await storage.locator('[data-device-boot-enabled]').check();
  const bootMethod=storage.locator('#device-storage-boot-method');
  assert.equal(await storage.getByLabel('Boot Storage Source').count(),0);
  assert.deepEqual(await bootMethod.locator('option').allTextContents(),
    ['Not Recorded','No RAID','Hardware RAID','ZFS','Use An Existing ZFS Pool','Other']);
  await bootMethod.selectOption('pool');
  const bootPool = storage.getByLabel('Existing ZFS Boot Pool');
  await bootPool.selectOption({label: 'Fictional Data Pool'});
  await poolName.fill('Renamed Data Pool');
  await poolName.press('Tab');
  assert.equal(await bootPool.locator('option:checked').innerText(), 'Renamed Data Pool');
  assert.equal(await storage.locator('#device-storage-boot-drive-type').count(),0);
  await bootMethod.selectOption('Hardware RAID');
  assert.equal(await bootPool.count(),0);
  assert.ok(await storage.locator('#device-storage-boot-configuration').isVisible());
  await bootMethod.selectOption('ZFS');
  assert.ok(await storage.locator('#device-storage-boot-pool-name').isVisible());
  await bootMethod.selectOption('pool');
  await bootPool.selectOption({label:'Renamed Data Pool'});
  await storage.getByRole('button', {name: 'Remove Pool', exact: true}).click();
  assert.equal(await vdevs.count(), 1);
  await storage.getByLabel('New Storage Configuration').selectOption('Hardware RAID');
  await storage.getByRole('button', {name: 'Add Storage', exact: true}).click();
  // Inspect the real rendered draft; do not mutate the originating Device record.
  const projected=await page.evaluate(()=>{
    const legacy={storage:'2',storageUnit:'TB',storageType:'HDD',raid:'RAID 1',driveCount:'2'};
    const original=JSON.stringify(legacy);
    const workstation=storageEditorValues('Desktop',legacy);
    const laptop=storageEditorValues('Laptop',{storage:'512',storageUnit:'GB',storageType:'NVMe SSD'});
    const ordinaryWorkstation=storageEditorValues('Desktop',{storage:'512',storageUnit:'GB',storageType:'NVMe SSD'});
    if(!simpleStorageEntry('Laptop',laptop)||!simpleStorageEntry('Desktop',ordinaryWorkstation)||simpleStorageEntry('Desktop',workstation))
      throw Error('Legacy ordinary capacity must remain simple; recorded RAID must remain advanced');
    return {workstation,laptop,unchanged:JSON.stringify(legacy)===original,
      source:appState.devices.find(d=>d.id==='visual-device-0').typeDetails,
      nas:usesSharedStorage('NAS'),vm:usesSharedStorage('Desktop',true)};
  });
  assert.equal(projected.workstation.additionalStorage[0].method,'Hardware RAID');
  assert.equal(projected.workstation.additionalStorage[0].raidLevel,'RAID 1');
  assert.equal(projected.laptop.bootStorage.capacityMeaning,'recorded');
  assert.equal(projected.laptop.bootStorage.driveCount,undefined);
  assert.ok(projected.unchanged);
  assert.equal(projected.nas,false);
  assert.equal(projected.vm,false);
  assert.deepEqual(projected.source,before.devices.find(d=>d.id==='visual-device-0').typeDetails);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.deepEqual((await state(page)).devices, before.devices);

  // Save an actual Workstation record, reopen it, then edit a detached duplicate.
  await page.evaluate(() => {switchTab('devices'); openDeviceModal('visual-device-4');});
  await page.locator('#device-form-tab-hardware').click();
  await storage.getByText('Advanced Storage Configuration',{exact:true}).click();
  await storage.locator('[data-device-boot-enabled]').check();
  await storage.locator('#device-storage-boot-drive-type').selectOption('NVMe SSD');
  await storage.locator('#device-storage-boot-drive-count').fill('1');
  await storage.locator('#device-storage-boot-capacity').fill('512');
  await storage.locator('#device-storage-boot-unit').selectOption('GB');
  await storage.locator('#device-storage-boot-method').selectOption('No RAID');
  await storage.getByLabel('New Storage Configuration').selectOption('Hardware RAID');
  await storage.getByRole('button', {name:'Add Storage',exact:true}).click();
  await storage.locator('#device-storage-additional-0-name').fill('Data');
  await storage.locator('#device-storage-additional-0-drive-type').selectOption('HDD');
  await storage.locator('#device-storage-additional-0-drive-count').fill('2');
  await storage.locator('#device-storage-additional-0-capacity').fill('2');
  await storage.locator('#device-storage-additional-0-unit').selectOption('TB');
  await storage.locator('#device-storage-additional-0-raid-level').selectOption('RAID 1');
  await storage.getByLabel('New Storage Configuration').selectOption('ZFS');
  await storage.getByRole('button',{name:'Add Storage',exact:true}).click();
  await storage.locator('#device-storage-pool-0-name').fill('Workstation Pool');
  await layout.measure(page,'workstation');
  await storage.locator('#device-storage-vdev-0-0-layout').selectOption('Single');
  await storage.locator('#device-storage-vdev-0-0-drive-count').fill('1');
  await storage.locator('#device-storage-vdev-0-0-capacity').fill('2');
  await storage.locator('#device-storage-vdev-0-0-unit').selectOption('TB');
  await storage.locator('#device-storage-vdev-0-0-drive-type').selectOption('HDD');
  await page.locator('#device-editor-form').evaluate(form=>form.requestSubmit());
  const saved=await persisted(page,inventory=>inventory.devices.find(item=>item.id==='visual-device-4')?.typeDetails?.bootStorage?.capacity==='512','Workstation storage');
  const savedDetails=saved.devices.find(item=>item.id==='visual-device-4').typeDetails;
  assert.equal(savedDetails.additionalStorage[0].raidLevel,'RAID 1');
  assert.equal(savedDetails.zfsPools[0].name,'Workstation Pool');
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => {switchTab('devices'); duplicateDevice('visual-device-4');});
  await page.locator('#device-form-tab-hardware').click();
  assert.equal(await storage.locator('#device-storage-boot-capacity').inputValue(),'512');
  await storage.locator('#device-storage-boot-capacity').fill('1024');
  await storage.locator('#device-storage-additional-0-capacity').fill('4');
  await layout.measure(page,'duplicate-storage');
  await storage.locator('#device-storage-pool-0-name').fill('Unsaved Pool Name');
  const source=await page.evaluate(()=>{
    captureDeviceDetailFieldValues();
    return appState.devices.find(item=>item.id==='visual-device-4').typeDetails;
  });
  assert.deepEqual(source,savedDetails);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.deepEqual((await state(page)).devices,saved.devices);

  // A linked boot pool is saved and reopened without duplicating its VDEVs.
  await page.evaluate(()=>openDeviceModal('visual-device-4'));
  await page.locator('#device-form-tab-hardware').click();
  await bootMethod.selectOption('pool');
  await bootPool.selectOption({label:'Workstation Pool'});
  await page.locator('#device-editor-form').evaluate(form=>form.requestSubmit());
  const linked=await persisted(page,inventory=>inventory.devices.find(item=>item.id==='visual-device-4')?.typeDetails?.bootStorage?.source==='pool','Linked boot pool');
  const linkedDetails=linked.devices.find(item=>item.id==='visual-device-4').typeDetails;
  assert.deepEqual(linkedDetails.bootStorage,{source:'pool',poolId:savedDetails.zfsPools[0].id});
  assert.deepEqual(linkedDetails.zfsPools,savedDetails.zfsPools);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>openDeviceModal('visual-device-4'));
  await page.locator('#device-form-tab-hardware').click();
  assert.equal(await bootMethod.inputValue(),'pool');
  assert.equal(await bootPool.inputValue(),savedDetails.zfsPools[0].id);
  await bootMethod.selectOption('No RAID');
  assert.ok(await storage.locator('#device-storage-boot-drive-type').isVisible());
  assert.deepEqual(await page.evaluate(()=>{captureDeviceStorageValues();return deviceDetailFormValues.bootStorage;}),
    {source:'independent',method:'No RAID',capacityMeaning:'perDrive'});
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.deepEqual((await state(page)).devices,linked.devices);
  layout.finish();
}

// Catalogue suggestions must save independently of existing Device records.
async function checkCatalogues({page}) {
  const catalogue=(required,extra={},manager=false)=>({
    root:'#modal-content.catalogue-modal',required,role:'Devices editor',source:'interface/screens/device-management.html',
    ...(manager?{}:{cap:580}),rules:()=>({
      '#catalog-modal-title':{count:1,title:true,contrast:true},
      '.catalog-modal-head .app-modal-close':{count:1,reachable:true},
      'form > .catalog-modal-actions > button':{count:2,reachable:true,title:true},
      'form > .catalog-modal-actions > .btn-outline':{count:1,text:'Cancel'},
      ...(manager?{'form > .catalog-modal-actions > .btn-primary':{count:1,text:'Done'}}:{}),...extra
    })
  });
  const softwareLayout=extra=>({...catalogue('#software-custom-name',extra),gutter:18});
  const manager=catalogue('#device-catalogue-new-entry-input',{
    '#device-catalogue-search-input':{count:1},'[data-action="add-device-type-or-location"]':{count:1,title:true,reachable:true}
  },true);
  const layout=layoutSuite({
    manufacturer:catalogue('#manufacturer-name',{'[name="catalogue-manufacturer-device-type"]:checked':{count:1}}),
    'built-in-maker':catalogue('#built-in-manufacturer-name',{'#built-in-manufacturer-hidden':{count:1}}),
    'built-in-model':catalogue('#built-in-model-name',{'#built-in-model-hidden':{count:1}}),
    'model-disabled':catalogue('#model-device-type:disabled'),model:catalogue('#model-device-type:enabled',{'#model-name':{count:1}}),
    software:softwareLayout({'[data-action="software-custom-save"]':{count:1}}),
    'software-invalid':softwareLayout({'#software-custom-error':{count:1,contrast:true},'[name="software-custom-type"]:focus':{count:1}}),
    service:catalogue('#server-service-name-input'),types:manager,locations:manager,
    rename:catalogue('#device-catalogue-rename-value',{},true),
    inline:editorLayout('#review-new-manufacturer',{'#device-form-panel-general':{count:1}},true)
  });
  const before = await state(page);
  await page.evaluate(() => {activeDeviceDetailsTab = 'manufacturers'; switchTab('devices'); openHardwareManufacturerManager();});
  const invalidManufacturer = page.locator('#manufacturer-error');
  const manufacturerName = page.locator('#manufacturer-name');
  const originalToast = await page.locator('#toast-message').textContent();
  await page.evaluate(() => saveHardwareManufacturer());
  assert.equal(await invalidManufacturer.innerText(), 'Enter a manufacturer name.');
  assert.equal(await manufacturerName.getAttribute('aria-describedby'),'manufacturer-error');
  assert.equal(await manufacturerName.getAttribute('aria-invalid'),'true');
  const typesGroup=page.locator('[data-multi-device-types="manufacturers"]');
  assert.ok(await typesGroup.evaluate(el=>el.getAttribute('aria-describedby')?.includes('manufacturer-error-2')));
  assert.equal(await page.evaluate(()=>document.activeElement.id),'manufacturer-name');
  assert.equal(await page.locator('#toast-message').textContent(),originalToast);
  await page.locator('input[name="catalogue-manufacturer-device-type"][value="Desktop"]').check();
  assert.equal(await typesGroup.getAttribute('aria-describedby'),null);
  assert.ok(await invalidManufacturer.isVisible());
  await manufacturerName.fill('Fictional Manufacturer');
  assert.ok(await invalidManufacturer.isHidden());
  assert.equal(await manufacturerName.getAttribute('aria-invalid'),null);
  await layout.measure(page,'manufacturer');
  await page.evaluate(() => saveHardwareManufacturer());
  await persisted(page, value => value.settings.hardwareCatalogue?.some(item => item.manufacturer === 'Fictional Manufacturer' && item.type === 'Desktop'), 'Manufacturer association');
  // The earlier empty-selection check is separate from the duplicate-name feedback.
  await page.evaluate(()=>openHardwareManufacturerManager());
  await page.locator('#manufacturer-name').fill('Fictional Manufacturer');
  await page.locator('input[name="catalogue-manufacturer-device-type"][value="Desktop"]').check();
  const beforeDuplicate=(await state(page)).settings.hardwareCatalogue;
  await page.evaluate(()=>saveHardwareManufacturer());
  assert.equal(await page.locator('#manufacturer-error').innerText(),'This manufacturer already has a custom association for a selected device type.');
  assert.equal(await page.locator('#manufacturer-name').getAttribute('aria-invalid'),'true');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'manufacturer-name');
  assert.equal(await page.locator('[data-multi-device-types="manufacturers"]').getAttribute('aria-describedby'),null);
  assert.deepEqual((await state(page)).settings.hardwareCatalogue,beforeDuplicate);
  await page.evaluate(()=>closeModal(true));
  await page.evaluate(() => openHardwareModelManager());
  const type = page.locator('#model-device-type');
  assert.ok(await type.isDisabled());
  await layout.measure(page,'model-disabled');
  await page.evaluate(()=>saveHardwareModel());
  assert.equal(await page.locator('#model-name').getAttribute('aria-invalid'),'true');
  assert.equal(await page.locator('#hardware-model-manufacturer-select').getAttribute('aria-invalid'),'true');
  assert.equal(await type.getAttribute('aria-invalid'),null);
  await page.locator('#hardware-model-manufacturer-select').selectOption('Fictional Manufacturer');
  assert.equal(await page.locator('#hardware-model-manufacturer-select').getAttribute('aria-invalid'),null);
  assert.equal(await page.locator('#model-name').getAttribute('aria-invalid'),'true');
  assert.deepEqual(await type.locator('option').evaluateAll(options => options.map(option => option.value)), ['', 'Desktop']);
  await type.selectOption('Desktop');
  await page.locator('#model-name').fill('Fictional Desktop Model');
  await layout.measure(page,'model');
  await page.evaluate(() => saveHardwareModel());
  await persisted(page, value => value.settings.hardwareCatalogue?.some(item => item.manufacturer === 'Fictional Manufacturer' && item.model === 'Fictional Desktop Model' && item.type === 'Desktop'), 'Model suggestion');

  // Archiving an unused suggestion retains its identity for restoration.
  await page.evaluate(() => openSoftwareCatalogueEditor());
  await page.evaluate(()=>saveCustomSoftwareEntry());
  assert.equal(await page.locator('#software-custom-name').getAttribute('aria-invalid'),'true');
  assert.ok(await page.locator('[data-multi-device-types="software"]').getAttribute('aria-describedby'));
  assert.equal(await page.evaluate(()=>document.activeElement.id),'software-custom-name');
  await page.locator('#software-custom-name').fill('  libreOFFICE ');
  assert.match(await page.locator('#software-custom-error').innerText(),/already exists/);
  assert.equal(await page.locator('#software-custom-name').getAttribute('aria-invalid'),'true');
  await page.evaluate(()=>saveCustomSoftwareEntry());
  assert.match(await page.locator('#software-custom-error').innerText(),/already exists/);
  await page.locator('#software-custom-name').fill('Fictional Software');
  assert.equal(await page.locator('#software-custom-name').getAttribute('aria-invalid'),null);
  assert.ok(await page.locator('[data-multi-device-types="software"]').getAttribute('aria-describedby'));
  await page.locator('input[name="software-custom-type"][value="Desktop"]').check();
  await layout.measure(page,'software');
  await page.locator('input[name="software-custom-type"][value="Desktop"]').uncheck();
  await page.evaluate(() => saveCustomSoftwareEntry());
  assert.equal(await page.locator('#software-custom-error').innerText(), 'Choose at least one device type for this software.');
  assert.equal(await page.evaluate(()=>document.activeElement.name),'software-custom-type');
  assert.equal(await page.locator('[data-multi-device-types="software"]').getAttribute('aria-describedby'),'software-custom-error');
  await layout.measure(page,'software-invalid');
  await page.locator('input[name="software-custom-type"][value="Desktop"]').check();
  await page.evaluate(() => saveCustomSoftwareEntry());
  const software = (await persisted(page, value => value.settings.installedSoftware?.some(item => item.label === 'Fictional Software'), 'Custom software')).settings.installedSoftware.find(item => item.label === 'Fictional Software');
  await page.evaluate(key => archiveSoftwareCatalogueEntry(key), software.key);
  assert.ok((await state(page)).settings.installedSoftware.find(item => item.key === software.key).archived);
  assert.equal(await page.evaluate(key=>getDeviceDetailFieldLabel(key,'Desktop'),software.key),software.label);
  await page.evaluate(key => restoreArchivedSoftwareEntry(key), software.key);
  assert.ok(!(await state(page)).settings.installedSoftware.find(item => item.key === software.key).archived);

  await page.evaluate(() => openServerServiceEditor());
  await page.locator('#server-service-name-input').fill('  FILE server ');
  await page.evaluate(()=>saveServerServiceEntry(''));
  assert.match(await page.locator('#catalogue-manager-name-error').innerText(),/already exists/);
  await page.locator('#server-service-name-input').fill('Fictional Server Service');
  assert.equal(await page.locator('#server-service-name-input').getAttribute('aria-invalid'),null);
  await layout.measure(page,'service');
  await page.evaluate(() => saveServerServiceEntry(''));
  const service = (await persisted(page, value => value.settings.serverFunctions?.some(item => item.label === 'Fictional Server Service'), 'Custom server service')).settings.serverFunctions.find(item => item.label === 'Fictional Server Service');
  await page.evaluate(key => archiveServerService(key), service.key);
  assert.ok((await state(page)).settings.serverFunctions.find(item => item.key === service.key).archived);
  await page.evaluate(key => restoreArchivedServerService(key), service.key);
  assert.ok(!(await state(page)).settings.serverFunctions.find(item => item.key === service.key).archived);
  await page.evaluate(()=>openBuiltInManufacturerEditor('Dell'));
  await layout.measure(page,'built-in-maker');
  await page.locator('.catalog-modal-actions [data-action="close-modal"]').click();
  await page.evaluate(()=>{
    for(const [type,makers] of Object.entries(builtInHardwareSuggestions))
      for(const [maker,models] of Object.entries(makers))
        if(models.length)return openBuiltInHardwareModelEditor(JSON.stringify([type,maker,models[0]]));
    throw Error('No built-in hardware model available');
  });
  await layout.measure(page,'built-in-model');
  await page.locator('.catalog-modal-actions [data-action="close-modal"]').click();
  await page.evaluate(()=>openManageTypesModal());
  await layout.measure(page,'types');
  await page.getByRole('button',{name:'Done',exact:true}).click();

  await page.evaluate(() => openManageLocationsModal());
  await layout.measure(page,'locations');
  await page.locator('[data-action="delete-device-type-or-location"][data-name="Office"]').click();
  assert.ok(await page.locator('.device-catalogue-manager').isVisible());
  assert.equal(await page.locator('#delete-dialog').count(), 0);
  assert.equal(await page.locator('#toast-message').innerText(),'This location is in use and cannot be deleted.');
  await page.locator('#toast.opacity-0').waitFor({state:'attached'});
  await page.locator('[data-action="rename-device-catalogue-entry"][data-name="Office"]').click();
  const rename = page.locator('#device-catalogue-rename-value');
  await rename.fill('Unsaved Office');
  await layout.measure(page,'rename');
  await page.keyboard.press('Escape');
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  assert.equal(await rename.inputValue(), 'Unsaved Office');
  await page.getByRole('button', {name: 'Done', exact: true}).click();
  await page.getByRole('button', {name: 'Discard Changes', exact: true}).click();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  assert.deepEqual((await state(page)).settings.deviceLocations, before.settings.deviceLocations);

  // Inline catalogue creation selects the new suggestion without saving the Device draft.
  await page.evaluate(() => duplicateDevice('visual-device-4'));
  await page.locator('#dev-name').fill('Unsaved duplicate');
  await page.locator('#device-form-tab-general').click();
  await page.evaluate(() => openInlineDeviceQuickAdd('manufacturer'));
  await page.locator('#toast.opacity-0').waitFor({state:'attached'});
  const previousToast = await page.locator('#toast-message').textContent();
  await page.evaluate(() => saveInlineHardwareQuickAdd('manufacturer'));
  const inlineName = page.locator('#review-new-manufacturer');
  assert.equal(await inlineName.getAttribute('aria-invalid'),'true');
  assert.equal(await inlineName.getAttribute('aria-describedby'),'review-new-manufacturer-error');
  assert.equal(await page.locator('#review-new-manufacturer-error').innerText(),'Enter a name of 100 characters or fewer.');
  assert.equal(await page.locator('#toast-message').textContent(),previousToast);
  await inlineName.fill('Fictional Inline Manufacturer');
  assert.equal(await inlineName.getAttribute('aria-invalid'),null);
  await checkHardwareCatalogueBoundary(page,'Workstation PC — manufacturer quick-add open');
  await layout.measure(page,'inline');
  await page.evaluate(() => saveInlineHardwareQuickAdd('manufacturer'));
  assert.equal(await page.locator('#dev-manufacturer').inputValue(), 'Fictional Inline Manufacturer');
  assert.equal(await page.locator('#dev-name').inputValue(), 'Unsaved duplicate');
  await page.locator('[data-action="device-inline-quick-open"][data-kind="model"]').click();
  assert.ok(await page.locator('[data-review-create="model"]').isVisible());
  await checkHardwareCatalogueBoundary(page,'Workstation PC — model quick-add open');
  await page.locator('[data-review-create="model"] [data-action="device-inline-quick-cancel"]').click();
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  const current = await state(page);
  assert.ok(current.settings.hardwareCatalogue.some(item => item.manufacturer === 'Fictional Inline Manufacturer' && item.type === 'Desktop'));
  assert.deepEqual(current.devices, before.devices);
  layout.finish();
}

// Check the existing VM editor, host choices, historical status and live power saves.
async function checkVirtualMachines({page, context, address}) {
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => {switchTab('devices'); openDeviceModal('visual-device-1');});
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-status').inputValue(), '__keep_legacy_status__');
  assert.match(await page.locator('#dev-status option:checked').innerText(), /Active.*historical VM status/);
  assert.ok(await page.locator('#dev-virtual-host').isHidden());
  assert.equal(await page.locator('#dev-virtual-host option').count(), 1);
  await page.locator('#dev-status').selectOption('Powered Off');
  const cpu=page.locator('#dev-vm-vcpu'),ram=page.locator('#dev-vm-ram-gb');
  const originalCpu=await cpu.inputValue(),originalRam=await ram.inputValue(),beforeInvalid=await state(page);
  await cpu.fill('-1');await ram.fill('0');
  await page.locator('#device-editor-form').evaluate(form=>form.requestSubmit());
  assert.equal(await cpu.getAttribute('aria-invalid'),'true');assert.equal(await ram.getAttribute('aria-invalid'),'true');
  assert.ok(await cpu.evaluate(el=>el===document.activeElement));
  await cpu.fill('2');assert.equal(await cpu.getAttribute('aria-invalid'),null);assert.equal(await ram.getAttribute('aria-invalid'),'true');
  await cpu.fill(originalCpu);await ram.fill(originalRam);
  assert.deepEqual((await state(page)).devices,beforeInvalid.devices);
  await page.locator('#device-editor-form').evaluate(form => form.requestSubmit());
  const saved = await persisted(page, inventory => inventory.devices.some(item =>
    item.id === 'visual-device-1' && item.status === 'Powered Off'), 'VM power status');
  assert.equal(saved.devices.find(item => item.id === 'visual-device-1').virtualHostId, 'visual-device-0');
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  const beforeDelete = await state(page);
  await page.evaluate(() => {switchTab('devices'); openDeviceDetailView('visual-device-0');});
  const details = page.locator('.device-details-dialog');
  const deleteButton = details.locator('[data-action="delete-device-from-details"]');
  assert.equal(await deleteButton.innerText(),'Delete Device');
  assert.ok(await details.getByRole('button',{name:'Edit Device',exact:true}).isVisible());
  await deleteButton.click();
  await page.waitForFunction(() => document.querySelector('#toast-message').textContent.includes('No other eligible Hypervisor'));
  await page.waitForFunction(() => !document.querySelector('[data-action="delete-device-from-details"]').disabled);
  assert.equal(await page.locator('#hypervisor-selection-dialog').count(), 0);
  assert.ok(await details.isVisible());
  assert.deepEqual((await state(page)).devices, beforeDelete.devices);
  await page.getByRole('button', {name: 'Close device details', exact: true}).click();
  await page.evaluate(() => {switchTab('devices'); openDeviceModal();});
  await page.locator('#device-editor-form').waitFor();
  await page.locator('#dev-deployment').selectOption('virtual');
  assert.equal(await page.locator('#dev-status').inputValue(), '');
  assert.ok(await page.locator('#dev-status').evaluate(control => control.required && !control.validity.valid));
  assert.deepEqual(await page.locator('#dev-status option').evaluateAll(options => options.map(option => option.value)),
    ['', 'Powered On', 'Powered Off']);
  assert.deepEqual(await page.locator('#dev-virtual-host option').evaluateAll(options => options.map(option => option.value)),
    ['', 'visual-device-0']);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  // A second eligible host is created in the disposable test inventory through the normal API.
  const session = await (await context.request.get(address + '/api/session')).json();
  const headers = {Origin: address, 'X-CSRF-Token': session.csrf_token};
  const response = await context.request.post(address + '/api/devices/create', {headers, data: {record: {
    id: 'test-hypervisor-02', name: 'Test Hypervisor 02', type: 'Server - Physical', status: 'Active',
    mountType: 'Unknown', location: 'Server Room', primaryIp: '',
    typeDetails: {serverService_Hypervisor: true, hypervisorProduct: 'KVM'}
  }}});
  assert.equal(response.status(), 200, await response.text());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => {switchTab('devices'); openDeviceModal('visual-device-1');});
  await page.locator('#device-editor-form').waitFor();
  assert.deepEqual(await page.locator('#dev-virtual-host option').evaluateAll(options => options.map(option => option.value)),
    ['', 'test-hypervisor-02']);
  await page.locator('#dev-virtual-host').selectOption('test-hypervisor-02');
  await page.locator('#device-editor-form').evaluate(form => form.requestSubmit());
  const migrated = await persisted(page, inventory => inventory.devices.some(item =>
    item.id === 'visual-device-1' && item.virtualHostId === 'test-hypervisor-02'), 'VM migration');
  const vm = migrated.devices.find(item => item.id === 'visual-device-1');
  assert.equal(vm.status, 'Powered Off');
  assert.equal(vm.virtualPlatform, 'KVM');
  assert.equal(vm.previousVirtualHosts.at(-1).hostId, 'visual-device-0');

  // Exercise the actual Details action after the guest has moved away.
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  await page.evaluate(() => openDeviceDetailView('visual-device-0'));
  const beforeRemoval = await state(page);
  page.once('dialog', dialog => dialog.dismiss());
  await deleteButton.click();
  await page.waitForFunction(() => !document.querySelector('[data-action="delete-device-from-details"]').disabled);
  assert.ok(await details.isVisible());
  assert.deepEqual((await state(page)).devices, beforeRemoval.devices);

  await page.route('**/api/devices/delete', route => route.fulfill({status: 409, json: {error: 'Fictional deletion conflict'}}));
  page.once('dialog', dialog => dialog.accept());
  await deleteButton.click();
  await page.waitForFunction(() => document.querySelector('#toast-message').textContent.includes('Fictional deletion conflict'));
  await page.waitForFunction(() => !document.querySelector('[data-action="delete-device-from-details"]').disabled);
  assert.ok(await details.isVisible());
  const rejected = await state(page);
  assert.deepEqual(rejected.devices, beforeRemoval.devices);
  assert.deepEqual(rejected.ipAllocations, beforeRemoval.ipAllocations);
  await page.unroute('**/api/devices/delete');

  page.once('dialog', dialog => dialog.accept());
  await deleteButton.click();
  await persisted(page, inventory => !inventory.devices.some(item => item.id === 'visual-device-0'), 'Host deletion');
  await page.locator('#modal-container').waitFor({state: 'hidden'});
}

async function checkDhcpDevice({page}) {
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  const before = await state(page);
  await page.evaluate(() => {switchTab('devices'); openDeviceModal();});
  const form = page.locator('#device-editor-form');
  await form.waitFor();
  await form.locator('#dev-type').selectOption('Desktop');
  await form.locator('#dev-name').fill('Fictional DHCP workstation');
  await form.locator('#dev-location').selectOption('Office');
  await page.locator('#device-form-tab-networking').click();
  await form.locator('#dev-subnet').selectOption('net-1');
  await form.locator('#dev-dhcp-assigned').check();
  assert.equal(await form.locator('#dev-subnet').inputValue(), 'net-1');
  for (const selector of ['#dev-ip', '#dev-ip-available', '#dev-ip-reserved']) {
    assert.ok(await form.locator(selector).isDisabled());
  }
  assert.equal(await form.locator('#dev-reservation').inputValue(),'');
  assert.ok(await form.locator('#dev-reservation option[value="reserved"]').evaluate(option=>option.disabled));
  assert.equal(await form.locator('[data-simple-primary-ip]').isChecked(),false);
  await form.evaluate(element => element.requestSubmit());
  const saved = await persisted(page, inventory => inventory.devices.some(item =>
    item.name === 'Fictional DHCP workstation' && item.dhcpAssigned === true), 'DHCP Device');
  const device = saved.devices.find(item => item.name === 'Fictional DHCP workstation');
  assert.equal(device.dhcpSubnetId, 'net-1');
  assert.equal(device.primaryIp, '');
  assert.deepEqual(saved.ipAllocations, before.ipAllocations);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => {activeDeviceDetailsTab='inventory'; switchTab('devices');});
  await page.locator('#inventory-view-selector').waitFor();
  const inventory = page.locator('[data-device-panel="inventory"]');
  const moreFilters = inventory.locator('#device-more-filters summary');
  assert.ok(await inventory.locator('#device-assignment-filter').isHidden());
  for (const id of ['device-search', 'device-type-filter', 'device-status-filter', 'device-location-filter']) {
    assert.ok(await inventory.locator('#'+id).isVisible());
  }
  await moreFilters.focus();
  await page.keyboard.press('Enter');
  await inventory.locator('#device-assignment-filter').selectOption('dhcp');
  assert.deepEqual(await inventory.locator('button.device-name').allTextContents(), [device.name]);
  await inventory.locator('#device-mount-filter').selectOption('unracked');
  await moreFilters.click();
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>caffootSetTheme('dark'));
  assert.equal(await moreFilters.textContent(), 'More Filters (2 Active)');
  assert.ok(await inventory.locator('#device-assignment-filter').isHidden());
  const removeMounting = inventory.getByRole('button',{name:'Remove Placement filter: Not In Rack'});
  const removeAssignment = inventory.getByRole('button',{name:'Remove Network Assignment filter: DHCP Assigned'});
  assert.ok(await removeAssignment.isVisible());
  assert.ok(await inventory.locator('.device-toolbar').evaluate(toolbar=>toolbar.scrollWidth<=toolbar.clientWidth));
  await removeMounting.click();
  assert.equal(await moreFilters.textContent(), 'More Filters (1 Active)');
  assert.deepEqual(await inventory.locator('button.device-name').allTextContents(), [device.name]);
  await moreFilters.click();
  await inventory.locator('#device-assignment-filter').selectOption('unassigned');
  assert.ok(!(await inventory.locator('button.device-name').allTextContents()).includes(device.name));
  await moreFilters.click();
  await inventory.locator('[data-action="clear-device-filters"]').click();
  await page.waitForFunction(()=>!document.querySelector('.device-toolbar[aria-busy="true"]'));
  assert.equal(await moreFilters.textContent(), 'More Filters');
  assert.equal(await inventory.locator('.device-active-filters').count(), 0);
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(()=>caffootSetTheme('light'));
  await page.evaluate(() => {activeDeviceDetailsTab='overview';deviceIntelligenceTab='overview';switchTab('devices');});
  await page.getByRole('tab', {name:'Data Quality', exact:true}).click();
  const missing = page.locator('[data-action="device-intelligence-drilldown"][data-kind="missing"][data-value="ip"]');
  assert.equal(await missing.locator('.quality-number').innerText(),
    String(Object.values(before.deviceDocumentationReasons).filter(reasons=>reasons.includes('ip')).length));
  await page.evaluate(id => openDeviceDetailView(id), device.id);
  assert.match(await page.locator('.device-details-dialog').innerText(), /DHCP Assigned/);
  await page.locator('[data-action="duplicate-device-from-details"]').click();
  await page.getByRole('button',{name:'Single Device',exact:true}).click();
  await form.waitFor();
  await page.locator('#device-form-tab-networking').click();
  assert.ok(!(await form.locator('#dev-dhcp-assigned').isChecked()));
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(id => {switchTab('devices');openDeviceModal(id);}, device.id);
  await form.waitFor();
  await page.locator('#device-form-tab-networking').click();
  assert.ok(await form.locator('#dev-dhcp-assigned').isChecked());
  assert.equal(await form.locator('#dev-subnet').inputValue(), 'net-1');
  await form.locator('#dev-dhcp-assigned').uncheck();
  assert.ok(await form.locator('#dev-ip').isEnabled());
  await form.evaluate(element => element.requestSubmit());
  const cleared = await persisted(page, inventory => inventory.devices.some(item =>
    item.id === device.id && !item.dhcpAssigned && !item.dhcpSubnetId), 'Clear DHCP association');
  assert.deepEqual(cleared.ipAllocations, before.ipAllocations);
}

async function checkSimpleStorage({page}) {
  for(const type of ['Laptop','Desktop']){
    await page.evaluate(()=>{switchTab('devices');openDeviceModal();});
    const form=page.locator('#device-editor-form');
    await form.waitFor();
    await form.locator('#dev-type').selectOption(type);
    await form.locator('#dev-name').fill('Fictional simple '+type);
    await form.locator('#dev-location').selectOption('Office');
    await page.locator('#modal-container #device-form-tab-hardware').click();
    const storage=form.locator('#device-storage-controls');
    assert.ok(await storage.locator('#device-simple-storage').isVisible());
    assert.equal(await storage.locator('[data-device-boot-enabled]').count(),0);
    assert.equal(await storage.locator('[data-device-storage-field="new-method"]').count(),0);
    await checkHardwareCatalogueBoundary(page,type+' — simple storage');
    await checkStorageBoundary(page,storage,type+' — simple storage');
    await storage.locator('#device-storage-simple-drive-type').selectOption('NVMe SSD');
    await storage.locator('#device-storage-simple-capacity').fill('512');
    await storage.locator('#device-storage-simple-unit').selectOption('GB');
    await storage.getByText('Advanced Storage Configuration',{exact:true}).click();
    assert.equal(await storage.locator('#device-simple-storage').count(),0);
    await checkStorageBoundary(page,storage,type+' — advanced storage');
    const prefix=type==='Laptop'?'boot':'additional-0';
    assert.equal(await storage.locator('#device-storage-'+prefix+'-capacity').inputValue(),'512');
    assert.equal(await storage.locator('#device-storage-'+prefix+'-drive-count').inputValue(),'');
    await storage.getByText('Advanced Storage Configuration',{exact:true}).click();
    assert.equal(await storage.locator('#device-storage-simple-capacity').inputValue(),'512');
    await page.locator('button[form="device-editor-form"][type="submit"]').click();
    const saved=await persisted(page,inventory=>inventory.devices.some(d=>d.name==='Fictional simple '+type),'Simple '+type+' storage');
    const record=saved.devices.find(d=>d.name==='Fictional simple '+type);
    const details=record.typeDetails;
    const entry=type==='Laptop'?details.bootStorage:details.additionalStorage[0];
    assert.equal(entry.capacity,'512');assert.equal(entry.driveType,'NVMe SSD');assert.equal(entry.unit,'GB');
    assert.equal(Object.hasOwn(entry,'driveCount'),false);assert.equal(Object.hasOwn(entry,'method'),false);
    if(type==='Laptop')assert.equal(entry.capacityMeaning,'recorded');
    else assert.equal(details.bootStorage,undefined);
    await page.locator('#modal-container').waitFor({state:'hidden'});
    await page.evaluate(id=>openDeviceModal(id),record.id);
    await form.waitFor();
    await page.locator('#modal-container #device-form-tab-hardware').click();
    assert.equal(await storage.locator('#device-storage-simple-capacity').inputValue(),'512');
    await page.evaluate(()=>closeModal(true));
    await page.locator('#modal-container').waitFor({state:'hidden'});
  }
}

async function checkTabletHardware(session) {
  const layout=layoutSuite({
    tablet:editorLayout('#device-form-panel-hardware',{
      '#device-detail-processor,#device-detail-memory,#device-detail-storage,#device-detail-network-connection':{count:4},
      '#device-detail-graphics,#device-detail-network-card':{count:0,present:0}
    })
  });
  const {page}=session;
  await page.evaluate(()=>{switchTab('devices');openDeviceModal();});
  const form=page.locator('#device-editor-form');
  await form.waitFor();
  await form.locator('#dev-type').selectOption('Tablet');
  await page.locator('#modal-container #device-form-tab-hardware').click();
  for(const key of ['processor','memory','memoryUnit','storage','storageUnit','networkConnection'])
    assert.ok(await form.locator('#device-detail-'+key.replace(/([a-z0-9])([A-Z])/g,'$1-$2').toLowerCase()).isVisible(),key);
  for(const key of ['graphics','networkCard'])assert.equal(await form.locator('#device-detail-'+key.replace(/([a-z0-9])([A-Z])/g,'$1-$2').toLowerCase()).count(),0,key);
  assert.equal(await form.locator('#device-tablet-recorded-hardware').count(),0);
  await checkHardwareCatalogueBoundary(page,'Tablet — ordinary hardware');
  await layout.measure(page,'tablet');
  await page.evaluate(()=>closeModal(true));
  // A detached fictional historical record exercises existing-value disclosure and capture.
  const result=await page.evaluate(()=>{
    const old=deviceEditorSoftwareSource;
    try{
      const values={graphics:'Recorded graphics',networkCard:'Recorded network'};
      deviceEditorSoftwareSource={type:'Tablet',typeDetails:values};
      const div=document.createElement('div');
      div.innerHTML=renderDeviceDetailFields('Tablet',values,'hardware',false);
      const historical=div.querySelector('#device-tablet-recorded-hardware');
      return {open:historical.open,graphics:historical.querySelector('#device-detail-graphics').value,
        network:historical.querySelector('#device-detail-network-card').value,
        active:getDetailFieldsForDeviceType('Tablet',false)};
    }finally{deviceEditorSoftwareSource=old;}
  });
  assert.equal(result.open,false);
  assert.equal(result.graphics,'Recorded graphics');
  assert.equal(result.network,'Recorded network');
  assert.ok(!result.active.includes('graphics')&&!result.active.includes('networkCard'));
  layout.finish();
}

// Exercise the actual persisted historical Tablet, not just detached markup.
async function checkPersistedTabletHardware({page,context,address,python,tmp}) {
  const session=await(await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const record={id:'historical-tablet-576',name:'Historical Tablet',type:'Tablet',
    status:'Active',mountType:'Not Applicable',location:'Office',primaryIp:'',typeDetails:{processor:'Recorded processor'}};
  const response=await context.request.post(address+'/api/devices/create',{headers,data:{record}});
  assert.equal(response.status(),200,await response.text());
  // Seed values from an older version without requiring ordinary new Tablet entry to expose them.
  python(
    "import sqlite3,sys\nwith sqlite3.connect(sys.argv[1]) as db:\n    db.execute(\"UPDATE inventory_devices SET record_json=json_set(record_json,'$.typeDetails.graphics','Recorded graphics','$.typeDetails.networkCard','Recorded network') WHERE id='historical-tablet-576'\")",
    [path.join(tmp,'inventory.sqlite3')]);
  const open=async()=>{
    await page.evaluate(id=>{switchTab('devices');openDeviceModal(id);},record.id);
    await page.locator('#device-editor-form').waitFor();
    await page.locator('#device-form-tab-hardware').click();
  };
  const save=async()=>{
    await page.locator('button[form="device-editor-form"][type="submit"]').click();
    await page.locator('#modal-container').waitFor({state:'hidden'});
  };
  const read=async()=>(await state(page)).devices.find(d=>d.id===record.id);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  const original=await read();
  await open();
  const disclosure=page.locator('#device-tablet-recorded-hardware');
  assert.equal(await disclosure.evaluate(el=>el.open),false);
  await disclosure.locator('summary').click();
  assert.equal(await disclosure.locator('#device-detail-graphics').inputValue(),'Recorded graphics');
  assert.equal(await disclosure.locator('#device-detail-network-card').inputValue(),'Recorded network');
  assert.ok(await disclosure.locator('#device-detail-network-card').evaluate(el=>el.readOnly));
  await disclosure.locator('#device-detail-graphics').fill('Corrected graphics');
  await save();
  const corrected=await read();
  assert.equal(corrected.typeDetails.graphics,'Corrected graphics');
  assert.equal(corrected.typeDetails.networkCard,'Recorded network');
  assert.equal(corrected.typeDetails.processor,original.typeDetails.processor);
  assert.equal(corrected.mountType,original.mountType);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await open();
  assert.equal(await disclosure.evaluate(el=>el.open),false);
  await disclosure.locator('summary').click();
  assert.equal(await disclosure.locator('#device-detail-graphics').inputValue(),'Corrected graphics');
  assert.equal(await disclosure.locator('#device-detail-network-card').inputValue(),'Recorded network');
  await page.locator('#device-form-tab-notes').click();
  assert.ok(await page.getByText('Record useful details and format your notes.',{exact:true}).isVisible());
  await page.locator('#dev-notes').fill('Unrelated Tablet edit');
  await save();
  const source=await read();
  assert.deepEqual(source.typeDetails,corrected.typeDetails);
  await page.evaluate(id=>duplicateDevice(id),record.id);
  await page.locator('#device-editor-form').waitFor();
  await page.locator('#dev-name').fill('Historical Tablet copy');
  await page.locator('#device-form-tab-hardware').click();
  assert.equal(await disclosure.evaluate(el=>el.open),false);
  await disclosure.locator('summary').click();
  assert.equal(await disclosure.locator('#device-detail-graphics').inputValue(),'Corrected graphics');
  assert.equal(await disclosure.locator('#device-detail-network-card').inputValue(),'Recorded network');
  await save();
  const inventory=await persisted(page,s=>s.devices.some(d=>d.name==='Historical Tablet copy'),'Historical Tablet copy');
  const copy=inventory.devices.find(d=>d.name==='Historical Tablet copy');
  assert.equal(copy.mountType,'Not Applicable');
  assert.ok(!copy.rackId&&!copy.rackShelfAccessoryId);
  assert.equal(copy.typeDetails.graphics,'Corrected graphics');
  assert.equal(copy.typeDetails.networkCard,'Recorded network');
  assert.deepEqual(inventory.devices.find(d=>d.id===record.id),source);
  console.log('Historical Tablet: saved correction, reload, unrelated edit and duplicate preservation passed.');
}

async function checkDevices(session) {
  const {page} = session;
  // Use the actual shared helper loaded before the feature modules.
  assert.deepEqual(await page.evaluate(() => [null, undefined, '', 0, '&<>"\'', '&amp;']
    .map(value => escapeHtml(value))), ['', '', '', '0', '&amp;&lt;&gt;&quot;&#39;', '&amp;amp;']);
  await checkMountingDefaults(session);
  await checkTabletHardware(session);
  await checkDeviceChartCounts(session);
  await checkInventoryAndDuplication(session);
  await checkReservationOwnership(session);
  await checkStorageControls(session);
  await checkServerSoftwareQuickAdd(session);
  await checkServerQuickAddContrast(session);
  await checkCatalogues(session);
  await checkNativeDevices(session);
  const before = await state(page);
  await page.evaluate(() => openDeviceModal('visual-device-4'));
  await page.locator('#device-editor-form').waitFor();
  await page.locator('#dev-name').fill('Unsaved workstation');
  await page.locator('.device-editor-dialog [data-action="device-editor-back"]').click();
  // Cancelling the discard question preserves the user's draft.
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  assert.equal(await page.locator('#dev-name').inputValue(), 'Unsaved workstation');
  await page.locator('#dev-name').fill('Reception Renamed');
  await page.locator('#device-editor-form').evaluate(form => form.requestSubmit());
  await persisted(page, inventory => inventory.devices.some(item => item.id === 'visual-device-4' && item.name === 'Reception Renamed'), 'Device rename');
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => {switchTab('devices'); openDeviceModal('visual-device-4');});
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-name').inputValue(), 'Reception Renamed');
  const current = await state(page);
  assert.deepEqual(current.devices.filter(item => item.id !== 'visual-device-4'), before.devices.filter(item => item.id !== 'visual-device-4'));
  // A rejected server save keeps the form and its editable values available for correction.
  await page.route('**/api/devices/edit/save', route => route.fulfill({status: 409, json: {error: 'Fictional conflicting edit'}}));
  await page.locator('#dev-name').fill('Rejected name');
  await page.locator('#device-editor-form').evaluate(form => form.requestSubmit());
  await page.waitForFunction(() => document.body.textContent.includes('Fictional conflicting edit'));
  assert.equal(await page.locator('#dev-name').inputValue(), 'Rejected name');
  assert.equal((await state(page)).devices.find(item => item.id === 'visual-device-4').name, 'Reception Renamed');
  await page.unroute('**/api/devices/edit/save');
  await checkVirtualMachines(session);
  await checkDhcpDevice(session);
  // Copy a historical physical Device with a retired mounting value.
  session.python(`
import sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("UPDATE inventory_devices SET record_json=json_set(record_json,'$.mountType','Mobile') WHERE id='visual-device-5'")
`, [path.join(session.tmp, 'inventory.sqlite3')]);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  const original = (await state(page)).devices.find(device => device.id === 'visual-device-5');
  await page.evaluate(() => {switchTab('devices'); duplicateDevice('visual-device-5');});
  await page.locator('#device-editor-form').waitFor();
  const mount = page.locator('#dev-mount-type');
  assert.equal(await mount.inputValue(), 'Unknown');
  assert.equal(await mount.locator('option[value="Mobile"]').count(), 0);
  await mount.selectOption('Floor Standing');
  await page.locator('#dev-name').fill('Copy with current mounting');
  await page.locator('#device-editor-form').evaluate(form => form.requestSubmit());
  const copied = await persisted(page, inventory => inventory.devices.some(device =>
    device.name === 'Copy with current mounting' && device.mountType === 'Floor Standing'), 'Copy with current mounting');
  assert.deepEqual(copied.devices.find(device => device.id === original.id), original);

  // An unlinked legacy combined value is also historical-only on a new copy.
  session.python(`
import sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("UPDATE inventory_devices SET record_json=json_set(record_json,'$.mountType','Tabletop / Shelf Mounted') WHERE id='visual-device-5'")
`, [path.join(session.tmp, 'inventory.sqlite3')]);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  const historical = (await state(page)).devices.find(device => device.id === 'visual-device-5');
  assert.ok(!historical.rackShelfAccessoryId);
  await page.evaluate(() => {switchTab('devices'); duplicateDevice('visual-device-5');});
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await mount.inputValue(), 'Unknown');
  assert.equal(await mount.locator('option[value="Tabletop / Shelf Mounted"]').count(), 0);
  assert.deepEqual((await state(page)).devices.find(device => device.id === historical.id), historical);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();

  // An occupied Rack must not select a conflicting placement or change the mounting.
  await page.evaluate(() => {
    const source = appState.devices.find(device => device.id === 'visual-device-2');
    source.rackUHeight = appState.racks.find(rack => rack.id === source.rackId).heightU;
    duplicateDevice(source.id);
  });
  assert.equal(await mount.inputValue(), 'Rack Mounted');
  assert.equal(await page.locator('#dev-rack-id').inputValue(), '');
}
async function checkRequiredDeviceName({page,context,address}) {
  const errorState=()=>({root:'.device-editor-dialog',required:'#device-editor-field-error',
    role:'Device editor validation',source:'interface/application.js',cap:1320,
    rules:()=>({
      '#dev-name':{count:1,fieldError:{selector:'#device-editor-field-error',group:'.device-review-field',
        duplicates:'[role="alert"],#toast-message,[data-device-editor-feedback]'}},
      '#device-editor-field-error':{count:1,contrast:true},
      '[data-device-editor-feedback]':{count:0}
    })});
  const layout=layoutSuite({missing:errorState(),duplicate:errorState()});
  const before=await state(page);
  await page.evaluate(()=>{switchTab('devices');openDeviceModal();});
  const form=page.locator('#device-editor-form');
  const name=form.locator('#dev-name');
  // With stock disabled, an unchanged new Device closes directly.
  await form.waitFor();
  assert.equal(await form.locator('#device-stock-source').count(),0);
  await page.keyboard.press('Escape');
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.evaluate(()=>openDeviceModal());
  await name.fill('Fictional unsaved parent');
  await page.evaluate(()=>createSubnetFromDevice());
  await page.locator('form[data-form-action="subnet"]').waitFor();
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await form.waitFor();
  assert.equal(await name.inputValue(),'Fictional unsaved parent');
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Keep Editing',exact:true}).click();
  await name.fill('');
  await page.keyboard.press('Escape');
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.evaluate(()=>openDeviceModal());
  const toast=await page.locator('#toast-message').textContent();
  await form.evaluate(element=>element.requestSubmit());
  const fieldError=form.locator('#device-editor-field-error');
  assert.equal(await fieldError.innerText(),'Enter a device name.');
  assert.equal(await name.getAttribute('aria-describedby'),'device-editor-field-error');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'dev-name');
  assert.equal(await page.locator('[data-device-editor-feedback]').isHidden(),true);
  assert.equal(await page.locator('#toast-message').textContent(),toast);
  for(const id of ['dev-type','dev-location'])assert.equal(await form.locator('#'+id).getAttribute('aria-invalid'),'true');
  await layout.measure(page,'missing');
  await name.fill('   ');assert.ok(await fieldError.isVisible());
  await form.locator('#dev-location').selectOption('Unknown');
  assert.equal(await fieldError.innerText(),'Enter a device name.');
  await name.fill('Hypervisor-01');
  assert.equal(await fieldError.innerText(),'A device with this name already exists. Choose a different name.');
  await name.fill('   ');assert.equal(await fieldError.innerText(),'Enter a device name.');
  await name.fill('HYPERVISOR-01');assert.equal(await fieldError.innerText(),'A device with this name already exists. Choose a different name.');
  await name.fill('Fictional unique name');assert.equal(await fieldError.count(),0);
  await name.fill('Hypervisor-01');
  await form.locator('#dev-type').selectOption('Switch');
  await form.locator('#dev-mount-type').selectOption('On A Desk');
  await form.evaluate(element=>element.requestSubmit());
  assert.equal(await fieldError.innerText(),'A device with this name already exists. Choose a different name.');
  await layout.measure(page,'duplicate');
  layout.finish();
  assert.equal(await form.locator('#dev-location').inputValue(),'Unknown');
  assert.deepEqual((await state(page)).devices,before.devices);
  await page.evaluate(()=>closeModal(true));
  // The server also remains authoritative when a name is saved independently
  // after this editor opened, without an inventory refresh.
  await page.evaluate(()=>openDeviceModal());
  await name.fill('Fictional concurrent Device');await form.locator('#dev-type').selectOption('Switch');
  await form.locator('#dev-mount-type').selectOption('On A Desk');
  await form.locator('#dev-location').selectOption('Unknown');
  const session=await(await context.request.get(address+'/api/session')).json();
  const concurrent=await context.request.post(address+'/api/devices/create',{
    headers:{Origin:address,'X-CSRF-Token':session.csrf_token},
    data:{record:{id:'concurrent-name',name:'Fictional concurrent Device',type:'Switch',status:'Active',location:'Unknown',mountType:'On A Desk',primaryIp:''}}
  });
  assert.equal(concurrent.status(),200,await concurrent.text());
  const rejected=page.waitForResponse(r=>r.url().endsWith('/api/devices/create')&&r.request().method()==='POST');
  await form.evaluate(element=>element.requestSubmit());
  assert.equal((await rejected).status(),400);
  await fieldError.waitFor();
  assert.equal(await fieldError.innerText(),'A device with this name already exists. Choose a different name.');
  await name.fill(' ');assert.equal(await fieldError.innerText(),'Enter a device name.');
  await name.fill('FICTIONAL CONCURRENT DEVICE');assert.match(await fieldError.innerText(),/already exists/);
  await name.fill('Fictional corrected Device');assert.equal(await fieldError.count(),0);
  const accepted=page.waitForResponse(r=>r.url().endsWith('/api/devices/create')&&r.request().method()==='POST');
  await form.evaluate(element=>element.requestSubmit());
  assert.equal((await accepted).status(),200);await page.locator('#modal-container').waitFor({state:'hidden'});
  const final=await state(page);assert.equal(final.devices.filter(d=>d.name==='Fictional concurrent Device').length,1);
  assert.equal(final.devices.filter(d=>d.name==='Fictional corrected Device').length,1);
}

async function checkSwitchPoe({page,context,address,python,tmp}) {
  const save=async()=>{
    await page.locator('button[form="device-editor-form"][type="submit"]').click();
    await page.locator('#modal-container').waitFor({state:'hidden'});
  };
  const close=async()=>{
    await page.evaluate(()=>closeModal(true));
    await page.locator('#modal-container').waitFor({state:'hidden'});
  };
  const open=async id=>{
    await page.evaluate(id=>{switchTab('devices');openDeviceModal(id);},id);
    await page.locator('#device-editor-form').waitFor();
    await page.locator('#device-form-tab-hardware').click();
  };
  const saved=async id=>(await state(page)).devices.find(d=>d.id===id);
  const session=await(await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  for(const type of ['Router','Firewall']) {
    const record={id:'poe-'+type.toLowerCase(),name:'Fictional '+type,type,mountType:'Unknown',location:'Office',primaryIp:'',status:'Active',
      typeDetails:{portCount:'10',networkCard:'Fictional Ethernet',networkConnection:'Ethernet',legacyNote:'Preserve'}};
    const response=await context.request.post(address+'/api/devices/create',{headers,data:{record}});
    assert.equal(response.status(),200,await response.text());
  }
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  for(const id of ['poe-switch','layer-switch','poe-router','poe-firewall']) {
    const original=await saved(id);
    await open(id);
    assert.equal(await page.locator('.device-editor-identity-fields #dev-status').count(),1);
    await checkHardwareCatalogueBoundary(page,id+' — physical network hardware');
    assert.equal(await page.locator('#device-detail-port-count').inputValue(),original.typeDetails.portCount);
    const hardware=await page.locator('#device-detail-fields-panel [data-device-detail-field]').evaluateAll(fields=>fields.map(f=>f.dataset.deviceDetailField));
    const ports=['portCount','poeSupport','poePortCount','poeBudget'];
    const expected=id==='poe-switch'?['management',...ports]:ports;
    assert.deepEqual(hardware.slice(0,expected.length),expected);
    assert.equal(hardware.filter(field=>field==='powerInputCount').length,1);
    if(id==='layer-switch'){
      assert.deepEqual(hardware,[...ports,'powerInputCount']);
      assert.equal(await page.locator('#device-detail-fields-panel .device-network-pair').count(),0);
    }
    if(id==='poe-firewall'){
      assert.deepEqual(hardware,[...ports,'powerInputCount','networkConnection']);
      assert.ok(await page.locator('#device-detail-fields-panel details[open] summary').filter({hasText:'Recorded Adapter Details'}).isVisible());
      assert.equal(await page.getByLabel('Network Card',{exact:true}).count(),0);
      assert.ok(await page.getByLabel('Connection Method',{exact:true}).isVisible());
      assert.equal(await page.locator('.saved-adapter').innerText(),'Recorded Adapter · Fictional Ethernet (Read Only)');
      const card=await page.locator('.saved-adapter').boundingBox();
      const method=await page.locator('#device-detail-network-connection').boundingBox();
      assert.ok(card.y>=method.y+method.height);
    }
    const support=page.locator('#device-detail-poe-support'),count=page.locator('#device-detail-poe-port-count');
    assert.equal(await page.locator('#device-port-count-help').innerText(),'Count shared Ethernet sockets once. Blank means unknown.');
    assert.equal(await page.locator('#device-detail-port-count').getAttribute('aria-describedby'),'device-port-count-help');
    assert.equal(await page.locator('#device-poe-help').innerText(),'Changing from Some clears the count on save.');
    assert.equal(await support.inputValue(),'');
    assert.equal(await count.isVisible(),false);
    await support.selectOption('some');await count.fill('3');
    await support.selectOption('all');assert.equal(await count.isVisible(),false);
    await support.selectOption('some');assert.equal(await count.inputValue(),'3');
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Discard Changes',exact:true}).click();
    await page.locator('#modal-container').waitFor({state:'hidden'});
    assert.deepEqual(await saved(id),original);
    await open(id);await support.selectOption('some');await count.fill('3');
    await save();
    assert.equal((await saved(id)).typeDetails.poePortCount,3);
    assert.equal((await saved(id)).typeDetails.legacyNote,'Preserve');
    await open(id);
    await page.locator('#device-detail-port-count').fill('4');
    await count.fill('4');
    const before=await saved(id);
    await page.locator('button[form="device-editor-form"][type="submit"]').click();
    await page.waitForFunction(()=>document.getElementById('device-detail-poe-port-count').getAttribute('aria-invalid')==='true');
    assert.match(await page.locator('#device-editor-field-error').innerText(),/positive whole PoE count/);
    assert.equal(await page.locator('[data-device-editor-feedback]').isHidden(),true);
    assert.equal(await page.evaluate(()=>document.activeElement.id),'device-detail-poe-port-count');
    assert.deepEqual(await saved(id),before);
    for(const invalid of ['-1','1.5','9007199254740992']) {
      await count.fill(invalid);
      await page.locator('button[form="device-editor-form"][type="submit"]').click();
      assert.deepEqual(await saved(id),before);
    }
    await count.fill('2');await save();
    // Capability changes remove obsolete counts only on Save.
    await open(id);await support.selectOption('none');await save();
    assert.equal((await saved(id)).typeDetails.poeSupport,'none');
    assert.equal(Object.hasOwn((await saved(id)).typeDetails,'poePortCount'),false);
    await open(id);await support.selectOption('all');await save();
    await page.evaluate(id=>{openDeviceDetailView(id);selectDeviceDetailsTab('hardware');},id);
    const text=await page.locator('#device-details-panel-hardware').innerText();
    assert.match(text,/All Ports Support PoE/);assert.match(text,/Number Of Non-PoE Ports/);
    await close();
    const sourceBeforeCopy=await saved(id);
    await page.evaluate(id=>duplicateDevice(id),id);await page.locator('#device-editor-form').waitFor();
    await page.locator('#dev-name').fill('Fictional duplicate '+id);
    if(id==='layer-switch'){
      // Historical mounting is retained on the source, not offered to a new copy.
      assert.equal(sourceBeforeCopy.mountType,'Desktop');
      const mount=page.locator('#dev-mount-type'),rack=page.locator('#dev-rack-id');
      assert.equal(await mount.inputValue(),'Unknown');
      assert.equal(await rack.inputValue(),'');
      await mount.selectOption('Rack Mounted');
      const beforeRejectedCopy=(await state(page)).devices;
      await page.locator('button[form="device-editor-form"][type="submit"]').click();
      await page.locator('#device-editor-field-error').waitFor({state:'visible'});
      assert.match(await page.locator('#device-editor-field-error').innerText(),/rack/i);
      assert.equal(await rack.getAttribute('aria-invalid'),'true');
      assert.ok(await page.locator('#modal-container').isVisible());
      assert.deepEqual((await state(page)).devices,beforeRejectedCopy);
      // The PoE copy needs no physical rack placement; choose a valid mounting deliberately.
      await mount.selectOption('On A Desk');
      assert.equal(await mount.inputValue(),'On A Desk');
    }
    await save();
    const duplicate=(await state(page)).devices.find(d=>d.name==='Fictional duplicate '+id);
    assert.ok(duplicate);
    assert.equal(duplicate.typeDetails.poeSupport,'all');assert.equal(duplicate.typeDetails.portCount,'4');
    assert.deepEqual(await saved(id),sourceBeforeCopy);
    if(id==='layer-switch'){
      assert.equal(duplicate.mountType,'On A Desk');
      assert.ok(!duplicate.rackId&&!duplicate.rackShelfAccessoryId);
      console.log('Layer 3 Switch: historical source, required rack rejection and deliberate desk-mounted PoE copy passed.');
    }
  }
  // An absent legacy total stays absent after an ordinary edit and after recording unknown capability.
  const record={id:'unknown-ports',name:'Fictional Unknown Ports',type:'Switch',mountType:'Unknown',location:'Office',primaryIp:'',status:'Active',typeDetails:{legacyNote:'Unknown total'}};
  const created=await context.request.post(address+'/api/devices/create',{headers,data:{record}});
  assert.equal(created.status(),200,await created.text());
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await open(record.id);await page.locator('#device-form-tab-notes').click();await page.locator('#dev-notes').fill('Preserve missing total');await save();
  assert.equal(Object.hasOwn((await saved(record.id)).typeDetails,'portCount'),false);
  for(const capability of ['some','all','none','']) {
    await open(record.id);await page.locator('#device-detail-poe-support').selectOption(capability);await save();
    const details=(await saved(record.id)).typeDetails;
    assert.equal(Object.hasOwn(details,'portCount'),false);assert.equal(Object.hasOwn(details,'poePortCount'),false);
    await page.evaluate(id=>{openDeviceDetailView(id);selectDeviceDetailsTab('hardware');},record.id);
    const text=await page.locator('#device-details-panel-hardware').innerText();
    assert.match(text,capability==='none'?/No PoE Ports/:capability==='all'?/All Ports Support PoE/:capability==='some'?/Some Ports Support PoE/:/Not Recorded/);
    assert.equal(text.includes('Number Of Non-PoE Ports'),false);
    await close();
  }
  for(const total of [null,0]) {
    const legacy={...record,id:'legacy-total-'+String(total),name:'Fictional Legacy Total '+String(total),typeDetails:{portCount:total}};
    // New invalid totals are rejected. Seed the historical value directly in
    // the disposable SQLite fixture, then exercise the real editor/save path.
    const rejected=await context.request.post(address+'/api/devices/create',{headers,data:{record:legacy}});
    assert.equal(rejected.status(),400,await rejected.text());
    const response=await context.request.post(address+'/api/devices/create',{headers,data:{record:{...legacy,typeDetails:{}}}});
    assert.equal(response.status(),200,await response.text());
    python(`
import json, sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    record = json.loads(db.execute("SELECT record_json FROM inventory_devices WHERE id=?", (sys.argv[2],)).fetchone()[0])
    record["typeDetails"]["portCount"] = json.loads(sys.argv[3])
    db.execute("UPDATE inventory_devices SET record_json=? WHERE id=?", (json.dumps(record), sys.argv[2]))
`,[path.join(tmp,'inventory.sqlite3'),legacy.id,JSON.stringify(total)]);
    await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
    await open(legacy.id);
    assert.equal(await page.locator('#device-detail-port-count').inputValue(),total===null?'':'0');
    await page.locator('#device-form-tab-notes').click();await page.locator('#dev-notes').fill('Keep historical total');await save();
    assert.equal((await saved(legacy.id)).typeDetails.portCount,total);
  }
  for(const id of ['poe-switch','layer-switch','poe-router','poe-firewall'])for(const width of [1440,390])for(const theme of ['light','dark']) {
    await page.setViewportSize({width,height:width===390?844:950});
    await page.evaluate(theme=>caffootSetTheme(theme),theme);await open(id);
    await page.locator('#device-detail-poe-support').selectOption('some');
    await page.locator('#device-detail-poe-port-count').fill('2');
    assert.ok(await page.locator('#device-detail-poe-port-count').isVisible());
    const panel=page.locator('#device-detail-fields-panel');
    assert.ok(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    if(process.env.CAFFOOT_AXE_SOURCE) {
      await page.addScriptTag({path:process.env.CAFFOOT_AXE_SOURCE});
      const result=await page.evaluate(()=>axe.run('#device-detail-fields-panel',{runOnly:['color-contrast']}));
      assert.deepEqual(result.violations,[]);assert.deepEqual(result.incomplete,[]);
    }
    await close();
  }
  await page.setViewportSize({width:1440,height:950});
  await open('visual-device-4');assert.equal(await page.locator('#device-detail-poe-support').count(),0);await close();
  await checkPhysicalPoeScope({page,context,address});
  console.log('Physical network PoE: all four types, legacy/unknown totals, draft/discard, save/reopen, duplicate, validation, responsive themes and scoped contrast passed');
}
async function checkPhysicalPoeScope({page,context,address}) {
  const rendered=await page.evaluate(()=>{
    const inspect=(type,values,virtual=false)=>{
      const root=document.createElement('div');root.innerHTML=renderDeviceDetailFields(type,values,'hardware',virtual);
      const choices=key=>{const input=root.querySelector('#device-detail-'+key.replace(/([a-z0-9])([A-Z])/g,'$1-$2').toLowerCase());return input?{value:input.value,options:Array.from(input.options||[]).map(o=>o.value)}:null;};
      return {port:choices('portCount'),raid:choices('raid'),storageType:choices('storageType'),poe:!!root.querySelector('#device-detail-poe-support')};
    };
    return {raidZero:inspect('NAS',{raid:0}),raidNumber:inspect('NAS',{raid:1}),raidLegacy:inspect('NAS',{raid:'Historical RAID'}),
      storageZero:inspect('Desktop',{storageType:0},true),storageLegacy:inspect('Desktop',{storageType:'Historical SSD'},true),
      physicalRouter:inspect('Router',{portCount:8}),virtualRouter:inspect('Router',{portCount:8},true),virtualFirewall:inspect('Firewall',{},true),
      otherTypes:['Desktop','NAS','Printer','UPS'].map(type=>inspect(type,{}))};
  });
  assert.equal(rendered.raidZero.raid.options.includes('0'),false);assert.equal(rendered.raidZero.raid.value,'');
  assert.ok(rendered.raidNumber.raid.options.includes('1'));assert.equal(rendered.raidNumber.raid.value,'');
  assert.equal(rendered.raidLegacy.raid.value,'Historical RAID');
  assert.equal(rendered.storageZero.storageType.options.includes('0'),false);
  assert.equal(rendered.storageLegacy.storageType.value,'Historical SSD');
  assert.equal(rendered.physicalRouter.port.value,'8');assert.equal(rendered.virtualRouter.port.value,'');
  assert.equal(rendered.virtualRouter.poe,false);assert.equal(rendered.virtualFirewall.poe,false);assert.equal(rendered.virtualFirewall.port,null);
  assert.ok(rendered.otherTypes.every(item=>!item.poe&&item.port===null));
  // A new draft retains compatible physical fields, excludes unsupported ones,
  // and restores the original entries when switching back before saving.
  await page.evaluate(()=>{switchTab('devices');openDeviceModal();});
  await page.locator('#device-editor-form').waitFor();
  await page.locator('#dev-type').selectOption('Switch');
  await page.locator('#device-form-tab-hardware').click();
  await page.locator('#device-detail-port-count').fill('24');
  await page.locator('#device-detail-poe-support').selectOption('some');
  await page.locator('#device-detail-poe-port-count').fill('8');
  await page.locator('#device-form-tab-general').click();
  await page.locator('#device-form-tab-general').click();
  await page.locator('#dev-type').selectOption('Router');
  await page.locator('#device-form-tab-hardware').click();
  assert.equal(await page.locator('#device-detail-port-count').inputValue(),'24');
  assert.equal(await page.locator('#device-detail-poe-support').inputValue(),'some');
  assert.equal(await page.locator('#device-detail-poe-port-count').inputValue(),'8');
  await page.locator('#device-form-tab-general').click();
  await page.locator('#dev-type').selectOption('Desktop');
  await page.locator('#device-form-tab-hardware').click();
  for(const field of ['port-count','poe-support','poe-port-count'])
    assert.equal(await page.locator('#device-detail-'+field).count(),0);
  await page.locator('#device-form-tab-general').click();
  await page.locator('#device-form-tab-general').click();
  await page.locator('#dev-type').selectOption('Router');
  await page.locator('#device-form-tab-hardware').click();
  assert.equal(await page.locator('#device-detail-port-count').inputValue(),'24');
  assert.equal(await page.locator('#device-detail-poe-support').inputValue(),'some');
  assert.equal(await page.locator('#device-detail-poe-port-count').inputValue(),'8');
  await page.evaluate(()=>closeModal(true));

  // Existing records have locked classification controls. Alter the DOM in
  // this disposable test to exercise the live submit guard, not an unused helper.
  await page.evaluate(()=>{switchTab('devices');openDeviceModal('poe-switch');});
  const existing=page.locator('#device-editor-form');
  await existing.waitFor();
  await page.waitForFunction(()=>!!document.getElementById('device-editor-form')?.editReservation);
  assert.equal(await page.locator('#dev-type').isDisabled(),true);
  assert.equal(await page.locator('#dev-deployment').isDisabled(),true);
  const beforeIdentity=(await state(page)).devices;
  let identityWrites=0;
  const observedWrite=request=>{
    if(request.method()==='POST'&&request.url().endsWith('/api/devices/edit/save'))identityWrites++;
  };
  page.on('request',observedWrite);
  for(const [type,deployment] of [['Router','physical'],['Desktop','physical'],['Switch','virtual']]){
    await existing.evaluate((form,[type,deployment])=>{
      form.querySelector('#dev-type').value=type;
      form.querySelector('#dev-deployment').value=deployment;
      form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
    },[type,deployment]);
    const feedback=page.locator('[data-device-editor-feedback]');
    await feedback.getByText('Device identity cannot be changed. Create a new device instead.',{exact:true}).waitFor();
    assert.equal(await existing.isVisible(),true);
    assert.deepEqual((await state(page)).devices,beforeIdentity);
    assert.equal(identityWrites,0);
  }
  page.off('request',observedWrite);
  await existing.evaluate(form=>{
    form.querySelector('#dev-type').value='Switch';
    form.querySelector('#dev-deployment').value='physical';
  });
  await page.evaluate(()=>closeModal(true));
  await page.locator('#modal-container').waitFor({state:'hidden'});
  console.log('Actual Device editor: compatible draft PoE fields retained, unsupported fields excluded, recorded type and deployment changes rejected before save.');
  const session=await(await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  for(const type of ['Router','Firewall']) {
    const record={id:'poe-virtual-'+type,name:'Fictional Virtual '+type,type,isVirtual:true,virtualHostId:'visual-device-0',virtualPlatform:'VMware ESXi',
      status:'Powered Off',mountType:'Not Applicable',location:'Office',primaryIp:'',typeDetails:{legacyNote:'Preserve VM data',...(type==='Router'?{portCount:8}:{})}};
    const response=await context.request.post(address+'/api/devices/create',{headers,data:{record}});
    assert.equal(response.status(),200,await response.text());
    const before=await state(page);
    for(const details of [{poeSupport:'all'},{poeSupport:'some',portCount:'8',poePortCount:2},...(type==='Firewall'?[{portCount:'8'}]:[])]) {
      const rejected=await context.request.post(address+'/api/devices/create',{headers,data:{record:{...record,id:'rejected-'+type,name:'Rejected '+type,typeDetails:details}}});
      assert.equal(rejected.ok(),false);assert.deepEqual((await state(page)).devices,before.devices);
    }
    await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
    await page.evaluate(id=>{switchTab('devices');openDeviceModal(id);},record.id);await page.locator('#device-editor-form').waitFor();
    assert.equal(await page.locator('#device-detail-poe-support').count(),0);
    // #574: VM resources share the existing General card, not physical Hardware.
    assert.equal(await page.locator('#device-form-tab-hardware').isVisible(),false);
    const physicalHardware=page.locator('#device-form-panel-hardware [data-physical-hardware]');
    assert.deepEqual(await physicalHardware.evaluateAll(sections=>sections.map(section=>({
      contents:section.querySelector('#device-interface-hardware')?'Network Interfaces':'Device Hardware',
      hidden:section.hidden
    }))),[{contents:'Device Hardware',hidden:true},{contents:'Network Interfaces',hidden:true}]);
    assert.equal(await page.locator('#device-interface-hardware').getByRole('button').count(),0);
    assert.equal(await page.getByRole('button',{name:/^(Add Network Interface|Add Interface|Remove Interface)$/}).count(),0);
    const resources=page.locator('#device-form-panel-general #virtual-fields');
    assert.equal(await resources.locator('#dev-vm-vcpu').isVisible(),true);
    assert.equal(await resources.locator('#dev-vm-ram-gb').isVisible(),true);
    assert.equal(await resources.locator('#virtual-drive-editor').isVisible(),true);
    assert.equal(await resources.getByRole('button',{name:'Add Virtual Drive',exact:true}).isVisible(),true);
    assert.equal(await page.locator('#device-detail-poe-support').count(),0);
    if(type==='Firewall')assert.equal(await page.locator('#device-detail-port-count').count(),0);
    if(type==='Router') {
      assert.equal(await page.locator('#device-detail-port-count').inputValue(),'');
      assert.equal(await page.evaluate(()=>captureDeviceDetailFieldValues().portCount),'');
    }
    await page.locator('#device-form-tab-notes').click();await page.locator('#dev-notes').fill('Unrelated VM edit');
    await page.locator('button[form="device-editor-form"][type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
    const saved=(await state(page)).devices.find(d=>d.id===record.id);assert.equal(saved.typeDetails.legacyNote,'Preserve VM data');
    assert.equal(Object.hasOwn(saved.typeDetails,'poeSupport'),false);
    await page.evaluate(id=>duplicateDevice(id),record.id);await page.locator('#device-editor-form').waitFor();
    assert.equal(await page.locator('#device-detail-poe-support').count(),0);if(type==='Firewall')assert.equal(await page.locator('#device-detail-port-count').count(),0);
    await page.evaluate(()=>closeModal(true));
    assert.equal(await page.evaluate(id=>buildDeviceDetailRows(appState.devices.find(d=>d.id===id),(name,value)=>name+': '+value),record.id).then(text=>text.includes('PoE')),false);
  }
  for(const type of ['Router','Firewall']) {
    await page.evaluate(()=>openDeviceModal());await page.locator('#device-editor-form').waitFor();
    await page.locator('#dev-name').fill('Fictional Draft Virtual '+type);await page.locator('#dev-type').selectOption(type);
    await page.locator('#device-form-tab-hardware').click();await page.locator('#device-detail-port-count').fill('8');
    await page.locator('#device-detail-poe-support').selectOption('some');await page.locator('#device-detail-poe-port-count').fill('2');
    await page.locator('#device-form-tab-general').click();
    await page.locator('#dev-type').selectOption(type==='Router'?'Firewall':'Router');
    await page.locator('#device-form-tab-hardware').click();assert.equal(await page.locator('#device-detail-poe-port-count').inputValue(),'2');
    await page.locator('#device-form-tab-general').click();await page.locator('#dev-deployment').selectOption('virtual');
    await page.locator('#dev-vm-purpose').selectOption(type);await page.locator('#dev-virtual-host').selectOption('visual-device-0');
    await page.locator('#dev-status').selectOption('Powered Off');
    assert.equal(await page.locator('#device-detail-poe-support').count(),0);
    await page.locator('button[form="device-editor-form"][type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
    const record=(await state(page)).devices.find(d=>d.name==='Fictional Draft Virtual '+type);
    assert.equal(record.isVirtual,true);assert.equal(Object.hasOwn(record.typeDetails,'poeSupport'),false);assert.equal(Object.hasOwn(record.typeDetails,'poePortCount'),false);
    if(type==='Firewall')assert.equal(Object.hasOwn(record.typeDetails,'portCount'),false);
  }
  console.log('Physical PoE scope: Router/Firewall VM creation, save and duplicate exclusions; direct API rejection; original generic RAID/storage/dropdown and VM port capture passed');
}

async function prepareSwitchMovements(session) {
  session.python(require('node:fs').readFileSync(path.join(__dirname,'../fixtures/switch_movement_inventory.py'),'utf8'),[session.tmp,session.credentials.secret]);
}

module.exports.runNative = () => run(checkNativeDevices).then(()=>run(checkDeviceTypeFilterOrdering,{prepare:prepareDeviceTypeFilter}));
// Name validation saves two additional Devices; use its own disposable inventory so count checks retain the six-Device fixture.
module.exports.checkIpDevices=checkIpDevices;
module.exports.checkPhysicalCatalogue=checkPhysicalCatalogue;
module.exports.prepareManualRecorder=prepareManualRecorder;
if (require.main === module) run(checkPhysicalCatalogue,{prepare:prepareManualRecorder}).then(()=>run(checkIpDevices)).then(()=>run(checkDeviceTypeFilterOrdering,{prepare:prepareDeviceTypeFilter})).then(()=>run(checkRequiredDeviceName)).then(()=>run(checkDevices)).then(()=>run(checkReservationRecovery)).then(()=>run(checkDeletionReviewedRevision)).then(()=>run(checkChildCompletion)).then(()=>run(checkDeletionCompletion)).then(()=>run(checkRelatedDeviceCompletion)).then(()=>run(checkSimpleStorage)).then(()=>run(checkSwitchPoe,{prepare:prepareSwitchMovements})).then(()=>run(checkPersistedTabletHardware)).catch(error => {console.error(error); process.exitCode = 1;});

module.exports.checkDevices=checkDevices;
module.exports.checkRequiredDeviceName=checkRequiredDeviceName;
module.exports.checkDhcpDevice=checkDhcpDevice;

module.exports.checkServerSoftwareQuickAdd=checkServerSoftwareQuickAdd;

module.exports.checkServerQuickAddContrast=checkServerQuickAddContrast;

module.exports.checkSwitchPoe=checkSwitchPoe;
module.exports.prepareSwitchMovements=prepareSwitchMovements;

module.exports.checkPhysicalPoeScope=checkPhysicalPoeScope;

module.exports.checkCatalogues=checkCatalogues;
module.exports.checkMountingDefaults=checkMountingDefaults;
module.exports.checkStorageControls=checkStorageControls;
module.exports.checkTabletHardware=checkTabletHardware;
module.exports.checkInventoryAndDuplication=checkInventoryAndDuplication;
module.exports.checkLateDeviceOpening=checkLateDeviceOpening;

module.exports.checkDeviceTypeFilterOrdering=checkDeviceTypeFilterOrdering;
module.exports.prepareDeviceTypeFilter=prepareDeviceTypeFilter;

module.exports.checkDeviceChartCounts=checkDeviceChartCounts;

module.exports.checkVirtualMachines=checkVirtualMachines;

module.exports.checkReservationOwnership=checkReservationOwnership;

module.exports.checkReservationRecovery=checkReservationRecovery;

module.exports.checkDeletionCompletion=checkDeletionCompletion;

module.exports.checkRelatedDeviceCompletion=checkRelatedDeviceCompletion;

module.exports.checkDeletionReviewedRevision=checkDeletionReviewedRevision;

module.exports.checkChildCompletion=checkChildCompletion;
