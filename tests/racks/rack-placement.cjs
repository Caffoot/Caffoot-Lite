// Check Rack placement, dimensions, shelf associations and printing against isolated inventory.
const assert=require('node:assert/strict'),path=require('node:path'),{spawnSync}=require('node:child_process');

// Exercise approved corrections against the runner's temporary HTTPS/SQLite inventory.
async function verifyRackDimensionsAndEditorActions({page,context}){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('https://127.0.0.1:8080/inventory');await page.locator('#app[aria-busy="false"]').waitFor();await page.bringToFront();
 const state=()=>page.evaluate(async()=>await(await fetch('/api/inventory/state',{cache:'no-store'})).json());
 const initial=await state(),device=initial.devices.find(d=>d.name==='Reception-PC'),rack=initial.racks[0];
 const close=async()=>{await page.evaluate(()=>closeModal(true));await page.locator('#modal-container').waitFor({state:'hidden'});};
 const openSoftware=async()=>{await page.evaluate(id=>openDeviceModal(id),device.id);await page.locator('#device-editor-form').waitFor();await page.getByRole('tab',{name:'Software & Firmware',exact:true}).click();};
 // Both built-in and custom platform choices must still save and reload.
 for(const [platform,version] of [['Windows','11'],['Fictional OS','2026-test']]){
  await openSoftware();
  await page.locator('#platform-select').selectOption(platform==='Windows'?platform:'__custom__');
  if(platform!=='Windows'){await page.locator('#platform-name').fill(platform);await page.locator('#platform-name').dispatchEvent('change');}
  await page.locator('#version-select').selectOption(platform==='Windows'?version:'__custom__');
  if(platform!=='Windows')await page.locator('#platform-version').fill(version);
  await page.getByRole('button',{name:'Save Device',exact:true}).click();
  await page.waitForFunction(async({id,platform,version})=>{const s=await(await fetch('/api/inventory/state',{cache:'no-store'})).json();const d=s.devices.find(d=>d.id===id);return d.typeDetails.softwarePlatform===platform&&d.typeDetails.softwareVersion===version;},{id:device.id,platform,version});
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();await openSoftware();
  assert.equal(await page.locator('#platform-name').inputValue(),platform);assert.equal(await page.locator('#platform-version').inputValue(),version);await close();
 }
 console.log('Built-in/custom platform persistence passed');
 // Follow the real Create Subnet action and return without changing the device draft.
 await page.evaluate(()=>{switchTab('devices');openDeviceModal();});await page.locator('#dev-type').selectOption('Desktop');await page.locator('#dev-name').fill('Unsaved Subnet Return');
 await page.getByRole('tab',{name:'Networking',exact:true}).click();
 await page.locator('[data-action="create-subnet-from-device"]').click();await page.locator('[data-action="cancel-subnet-modal"]').last().waitFor();
 await page.locator('[data-action="cancel-subnet-modal"]').last().click();await page.locator('#device-editor-form').waitFor();assert.equal(await page.locator('#dev-name').inputValue(),'Unsaved Subnet Return');await close();
 console.log('Subnet draft return passed');
 // Increase text size inside the shared editor without changing application styles.
 await openSoftware();
 for(const width of [1440,768,390]){
  await page.setViewportSize({width,height:950});
  const style=await page.addStyleTag({content:'#software-platform .device-review-field > label{font-size:18px;line-height:1.4}'});
  const fields=await page.locator('#software-platform').evaluate(root=>[...root.querySelectorAll('#platform-select,#version-select')].map(e=>{const label=e.closest('.device-review-field').querySelector('label');const control=e.classList.contains('caffoot-search-native')?e.nextElementSibling.querySelector('button'):e;return {top:control.getBoundingClientRect().top,labelBottom:label.getBoundingClientRect().bottom};}));
  if(width>700)assert.ok(Math.abs(fields[0].top-fields[1].top)<1);assert.ok(fields.every(x=>x.top>=x.labelBottom));await style.evaluate(e=>e.remove());
 }
 await close();await page.setViewportSize({width:1440,height:950});
 // The fixture's existing imported rack has no dimensions. Ordinary Edit must not supply them.
 await page.evaluate(id=>{switchTab('racks');selectedRackId=id;v13RackSection='inventory';v13RackDetailOpen=true;openRackModal(id);},rack.id);
 assert.equal(await page.locator('#rack-width').inputValue(),'');assert.equal(await page.locator('#rack-depth').inputValue(),'');
 await page.locator('#rack-name').fill('Recorded Identity Only');await page.locator('form[data-form-action="rack"] button[type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
 let saved=(await state()).racks.find(r=>r.id===rack.id);assert.equal(saved.widthMm,undefined);assert.equal(saved.depthMm,undefined);
 await page.evaluate(id=>openRackModal(id,true),rack.id);await page.locator('#rack-width').fill('0');await page.locator('#rack-depth').fill('1000');
 await page.locator('form[data-form-action="rack"]').evaluate(form=>form.requestSubmit());assert.equal(await page.locator('#rack-correction-dialog').count(),0);assert.equal((await state()).racks.find(r=>r.id===rack.id).widthMm,undefined);
 await page.locator('#rack-width').fill('750');await page.locator('form[data-form-action="rack"] button[type="submit"]').click();await page.locator('#rack-correction-dialog').waitFor();
 await page.locator('[data-action="rack-correction-cancel"]').click();assert.equal((await state()).racks.find(r=>r.id===rack.id).widthMm,undefined);
 await page.locator('form[data-form-action="rack"] button[type="submit"]').click();await page.locator('[data-action="rack-correction-accept"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
 await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();saved=(await state()).racks.find(r=>r.id===rack.id);assert.equal(saved.widthMm,750);assert.equal(saved.depthMm,1000);
 // Review and cancel a published-format import: the notice is truthful and no values change.
 const source={devices:[],racks:[{id:'missing',name:'Missing Dimensions',heightU:12},{id:'legacy',name:'Legacy Dimensions',heightU:12,width:700,depth:'900mm'}],subnets:[],vlans:[],ipAllocations:{},caffootBackup:{format:'caffoot-inventory',schemaVersion:1,app:'Caffoot Lite',appVersion:'1.3.3',exportedAt:'2026-11-06T00:00:00Z'}};
 const beforeImport=await state();await page.evaluate(()=>switchTab('settings'));await page.locator('.settings-screen .subnav [data-tab="data"]').click();
 const chooser=page.waitForEvent('filechooser');await page.locator('[data-action="next-import-pick"]').click();await(await chooser).setFiles({name:'fictional-v133.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(source))});
 await page.getByText('Missing rack dimensions remain unrecorded.',{exact:false}).waitFor();await page.locator('[data-next-import-action="cancel"]').click();
 const afterImport=await state();for(const key of ['devices','subnets','racks','rackAccessories','ipAllocations','changeHistory'])assert.deepEqual(afterImport[key],beforeImport[key]);
 assert.deepEqual(errors,[]);
 
 console.log('Rack dimensions and editor actions passed');
}

// Use the real Rack editor and Device controls with isolated fictional inventory.
async function verifyRackLocationDefaults({page,context}){
 page.setDefaultTimeout(15000);
 const state=async()=> (await context.request.get('https://127.0.0.1:8080/api/inventory/state')).json();
 await page.goto('https://127.0.0.1:8080/inventory');await page.locator('#app[aria-busy=false]').waitFor();
 await page.evaluate(()=>openRackModal());await page.locator('#rack-name').fill('Fictional Testd Rack 1');await page.locator('#rack-location').fill('Main Office');await page.locator('#rack-height').selectOption('42');await page.locator('#rack-width').fill('600');await page.locator('#rack-depth').fill('1000');await page.locator('[data-form-action=rack] [type=submit]').click();await page.waitForFunction(()=>document.getElementById('modal-container').classList.contains('hidden'));
 const rack=(await state()).racks.find(r=>r.name==='Fictional Testd Rack 1');assert.equal(rack.location,'Main Office');
 await page.evaluate(()=>openDeviceModal());await page.locator('#dev-type').selectOption('Router');await page.locator('#dev-mount-type').selectOption('Tabletop / Shelf Mounted');
 await page.evaluate(()=>{window.rackLocationTraces=[];const applyDefault=defaultDeviceLocationFromRack;defaultDeviceLocationFromRack=function(id,...selectionArguments){const form=document.getElementById('device-editor-form'),location=document.getElementById('dev-location');const trace={rackId:id,rackLocation:appState.racks.find(r=>r.id===id)?.location,options:[...location.options].map(o=>({value:o.value,label:o.textContent})),before:location.value,disabled:location.disabled,manual:form.dataset.locationManuallyOverridden,previousRack:form.dataset.locationRackId};applyDefault(id,...selectionArguments);trace.after=location.value;window.rackLocationTraces.push(trace);};});
 await page.locator('#dev-shelf-rack').selectOption(rack.id);
 const trace=await page.evaluate(()=>window.rackLocationTraces);console.log('Rack location trace: '+JSON.stringify(trace));await page.bringToFront();
 if(process.env.CAFFOOT_RACK_LOCATION_DIAGNOSE==='1'){assert.equal(trace.length,1);assert.equal(trace[0].rackLocation,'Main Office');assert.equal(trace[0].manual,'false');assert.equal(trace[0].disabled,false);assert(!trace[0].options.some(o=>o.value==='Main Office'));assert.equal(trace[0].after,'');console.log('REPRODUCED: real saved rack location is absent from Device options; correct change handler runs but cannot apply it.');return;}
 assert.equal(await page.locator('#dev-location').inputValue(),'Main Office');

 const checks=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
 const check=label=>{checks.push(label);console.log('PASS: '+label);};
 const close=async()=>{await page.evaluate(()=>closeModal(true));await page.waitForFunction(async()=>!Object.keys((await(await fetch('/api/inventory/state')).json()).deviceEditors||{}).length);};
 const open=async name=>{await page.evaluate(name=>openDeviceModal(name?appState.devices.find(d=>d.name===name).id:null),name);await page.locator('#device-editor-form').waitFor({state:'visible'});};
 const choose=async(id,label)=>{const select=page.locator('#'+id);if(await select.getAttribute('data-caffoot-search')){const trigger=page.locator('#'+id+' + .caffoot-select-host .caffoot-search-trigger');await trigger.scrollIntoViewIfNeeded();await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await trigger.click();await page.locator('.caffoot-search-popup:not([hidden]) input[type=search]').fill(label);await page.locator('.caffoot-search-popup:not([hidden]) [role=option]').filter({hasText:new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$')}).click();}else await select.selectOption({label});};
 const caption=()=>page.locator('#dev-location').evaluate(e=>e.classList.contains('caffoot-search-native')?e.nextElementSibling.querySelector('.caffoot-search-trigger span').textContent:e.selectedOptions[0]?.textContent);
 const save=async()=>{await page.locator('.device-review-footer [type=submit]').click();await page.waitForFunction(()=>document.getElementById('modal-container').classList.contains('hidden'));};
 const setupState=await state();assert(!setupState.settings.deviceLocations.includes('Main Office'));
 await close();const beforeDefault=await state();await open();await page.locator('#dev-type').selectOption('Router');await page.locator('#dev-mount-type').selectOption('Tabletop / Shelf Mounted');await choose('dev-shelf-rack',rack.name);assert.equal(await caption(),'Main Office');assert.equal(await page.locator('#device-editor-form').getAttribute('data-location-manually-overridden'),'false');assert.deepEqual((await state()).settings.deviceLocations,beforeDefault.settings.deviceLocations);assert.deepEqual((await state()).changeHistory,beforeDefault.changeHistory);
 await page.locator('[data-action=create-rack-shelf-from-device]').click();await page.locator('#rack-accessory-form [name=name]').fill('Fictional printer shelf');await page.locator('#rack-accessory-form [name=startU]').selectOption('9');await page.locator('#rack-accessory-form [type=submit]').click();await page.locator('#device-editor-form').waitFor();assert.equal(await page.locator('#dev-location').inputValue(),'Main Office');const shelf=(await state()).rackAccessories.find(a=>a.name==='Fictional printer shelf');assert.equal(await page.locator('#dev-rack-shelf').inputValue(),shelf.id);await page.locator('#dev-name').fill('Fictional defaulted router');await page.locator('#device-form-tab-networking').click();await page.locator('#dev-block').selectOption('__unassigned__');await page.locator('#dev-subnet').selectOption('net-0');await page.locator('#dev-ip').fill('10.0.10.235');await save();let record=(await state()).devices.find(d=>d.name==='Fictional defaulted router');assert.equal(record.location,'Main Office');assert.equal(record.rackShelfAccessoryId,shelf.id);assert.equal(record.rackUStart,null);assert.deepEqual((await state()).settings.deviceLocations,beforeDefault.settings.deviceLocations);
 await open(record.name);assert.equal(await page.locator('#dev-location').inputValue(),'Main Office');await choose('dev-location','Office');await save();record=(await state()).devices.find(d=>d.id===record.id);assert.equal(record.location,'Office');
 check('Real rack-only Main Office defaults, survives shelf creation and Save/reload; no managed location is created and no audit occurs before Save');
 await page.evaluate(async()=>{appState.deviceLocations=[...appState.deviceLocations,...Array.from({length:8},(_,i)=>'Fictional rack area '+i)];if(!await nextSettingsBridge.save('deviceLocations'))throw Error('Location fixture');for(const [id,location]of [['room-rack-b','Server Room'],['room-rack-c','Fictional Secondary Room'],['room-rack-empty',''],['room-rack-reserved','Racked'],...Array.from({length:3},(_,i)=>['room-rack-extra-'+i,'Office'])])if(!await nextRackBridge.save(id,{id,name:id,heightU:42,location}))throw Error('Rack fixture');});
 await open();await page.locator('#dev-type').selectOption('Router');await page.locator('#dev-mount-type').selectOption('Tabletop / Shelf Mounted');assert.equal(await page.locator('#dev-location').getAttribute('data-caffoot-search'),'true');assert.equal(await page.locator('#dev-shelf-rack').getAttribute('data-caffoot-search'),'true');const beforeSearch=await state();await choose('dev-shelf-rack',rack.name);assert.equal(await caption(),'Main Office');await choose('dev-shelf-rack','room-rack-c');assert.equal(await caption(),'Fictional Secondary Room');await choose('dev-location','Unknown');await choose('dev-shelf-rack',rack.name);assert.equal(await caption(),'Unknown');await choose('dev-shelf-rack','No Rack Association');assert.equal(await caption(),'Unknown');await page.evaluate(()=>{deviceFormDraft=captureDeviceFormDraft();closeModal(true);openDeviceModal();});await choose('dev-shelf-rack','room-rack-b');assert.equal(await caption(),'Unknown');await close();assert.deepEqual((await state()).changeHistory,beforeSearch.changeHistory);assert.deepEqual((await state()).settings.deviceLocations,beforeSearch.settings.deviceLocations);
 check('Real searchable Rack/Location controls update captions immediately; manual override survives rack switches, clearing and draft restoration');
 for(const tracked of [false,true]){await page.evaluate(({rackId,shelfId,tracked})=>{deviceFormDraft={type:'Router',mountType:'Tabletop / Shelf Mounted',rackId,rackShelfAccessoryId:shelfId,location:'',...(tracked?{locationRackId:rackId}:{})};openDeviceModal();},{rackId:rack.id,shelfId:shelf.id,tracked});await page.locator('#device-editor-form').waitFor();assert.equal(await caption(),'Main Office');await close();}
 await page.evaluate(({rackId,shelfId})=>{deviceFormDraft={type:'Router',mountType:'Tabletop / Shelf Mounted',rackId,rackShelfAccessoryId:shelfId,location:'Office',locationManuallyOverridden:true};openDeviceModal();},{rackId:rack.id,shelfId:shelf.id});assert.equal(await caption(),'Office');await choose('dev-shelf-rack','room-rack-b');assert.equal(await caption(),'Office');await close();
 for(const mounting of ['Tabletop / Shelf Mounted','Rack Mounted']){await open();await page.locator('#dev-type').selectOption('Router');await page.locator('#dev-mount-type').selectOption(mounting);const selector=mounting==='Rack Mounted'?'dev-rack-id':'dev-shelf-rack';await choose(selector,'room-rack-empty');assert.equal(await page.locator('#dev-location').inputValue(),'');assert(await page.locator('#dev-location').evaluate(e=>e.required&&e.willValidate&&e.validity.valueMissing));await choose(selector,'room-rack-reserved');assert.equal(await page.locator('#dev-location').inputValue(),'');await choose(selector,rack.name);assert.equal(await caption(),'Main Office');await choose('dev-location','Unknown');await choose(selector,'room-rack-b');assert.equal(await caption(),'Unknown');await close();}
 check('Blank restored Add drafts default on first render; manual restored values, both mounting paths and required validation remain protected');
 const saved=await state();await open(record.name);assert.equal(await caption(),'Office');await page.evaluate(()=>refreshDeviceDetailFields());await choose('dev-shelf-rack','room-rack-c');assert.equal(await caption(),'Fictional Secondary Room');await close();assert.deepEqual((await state()).devices,saved.devices);assert.deepEqual((await state()).changeHistory,saved.changeHistory);
 await page.evaluate(id=>duplicateDevice(id),record.id);await page.locator('#device-editor-form').waitFor();assert.equal(await caption(),'Office');await choose('dev-shelf-rack','room-rack-c');assert.equal(await caption(),'Fictional Secondary Room');await choose('dev-location','Unknown');await choose('dev-shelf-rack',rack.name);assert.equal(await caption(),'Unknown');await close();assert.deepEqual((await state()).devices,saved.devices);
 check('Edit retains its saved room until deliberate Rack selection; Duplicate preserves the copied area until an explicit new rack choice; Cancel leaves original inventory/history untouched');
 for(const width of [1440,390])for(const theme of ['light','dark']){await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.classList.toggle('dark',t==='dark'),theme);await open();await page.locator('#dev-type').selectOption('Router');await page.locator('#dev-mount-type').selectOption('Tabletop / Shelf Mounted');await choose('dev-shelf-rack',rack.name);assert.equal(await caption(),'Main Office');await page.locator('#dev-rack-shelf').selectOption(shelf.id);assert(await page.locator('#dev-location').evaluate(e=>e.validity.valid));await page.locator('#dev-location + .caffoot-select-host .caffoot-search-trigger').scrollIntoViewIfNeeded();await page.bringToFront();await close();}
 assert.deepEqual(errors,[]);console.log('Rack location default checks completed.');
}

async function verifyRackPrintAndForms({page,context}){
 const results=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('https://127.0.0.1:8080/inventory');await page.locator('#app[aria-busy="false"]').waitFor();await page.bringToFront();
 await page.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important}'});
 const initial=await page.evaluate(async()=>await(await fetch('/api/inventory/state')).json());
 const id=await page.evaluate(()=>appState.devices.find(d=>d.name==='Reception-PC').id);
 async function close(){await page.evaluate(()=>closeModal(true));await page.locator('#modal-container').waitFor({state:'hidden'});}
 for(const width of [1440,1024,768,390])for(const theme of ['light','dark'])for(const mode of ['add','edit','duplicate']){
  await page.setViewportSize({width,height:width===390?844:950});
  await page.evaluate(({theme,mode,id})=>{caffootSetTheme(theme);switchTab('devices');if(mode==='duplicate')duplicateDevice(id);else openDeviceModal(mode==='edit'?id:null);},{theme,mode,id});
  await page.locator('#device-editor-form').waitFor();
  if(mode==='add'){await page.locator('#dev-type').selectOption('Desktop');await page.locator('#dev-location').selectOption('Office');}
  await page.locator('#modal-content [role="tab"]').filter({hasText:'Software & Firmware'}).click();
  const software=await page.locator('#software-platform').evaluate(root=>{
   const rect=e=>{const r=e.getBoundingClientRect();return {top:r.top,left:r.left,width:r.width,height:r.height,bottom:r.bottom};};
   return {columns:getComputedStyle(root.querySelector('.device-review-form-grid')).gridTemplateColumns,fields:['platform-select','version-select'].map(id=>{let select=root.querySelector('#'+id),field=select.closest('.device-review-field'),label=field.querySelector('label'),shown=select.classList.contains('caffoot-search-native')?select.nextElementSibling.querySelector('button'):select;const s=getComputedStyle(label);return {id,label:label.textContent,...rect(label),lineHeight:s.lineHeight,fontSize:s.fontSize,control:rect(shown),options:[...select.options].map(o=>o.value)};})};
  });
  if(width>700)assert.ok(Math.abs(software.fields[0].control.top-software.fields[1].control.top)<1,'Platform dropdowns must align');
  for(const field of software.fields)assert.ok(field.height>=17,'Full labels must remain readable');
  await page.locator('#modal-content [role="tab"]').filter({hasText:'Networking',exact:true}).click();
  const networking=await page.locator('[data-action="create-subnet-from-device"]').evaluate(button=>{const hint=button.previousElementSibling,a=hint.getBoundingClientRect(),b=button.getBoundingClientRect();return {gap:b.top-a.bottom,hintClass:hint.className,buttonClass:button.className,buttonMargin:getComputedStyle(button).marginTop};});
  assert.equal(networking.gap,15);
  results.push({width,theme,mode,software,networking});await close();
  console.log('Measured',width,theme,mode);
 }

 await page.setViewportSize({width:1440,height:950});
 const dimensionCases=await page.evaluate(()=>{
  const rack=appState.racks[0],original=JSON.stringify(rack),rows=[];
  switchTab('racks');selectedRackId=rack.id;v13RackSection='inventory';v13RackDetailOpen=true;activeRackTab='settings';
  for(const values of [{},{widthMm:750,depthMm:1000},{width:700,depth:'900mm'},{widthMm:null,width:'800 mm',depth:' 900mm '},{widthMm:'',width:700,depthMm:'invalid',depth:900}]){
   for(const key of ['widthMm','depthMm','width','depth'])delete rack[key];Object.assign(rack,values);renderContent();
   const details=[...document.querySelectorAll('.rack-editor-field')].map(e=>e.textContent.trim());
   openRackModal(rack.id);
   const inputs=['rack-width','rack-depth'].map(id=>({value:document.getElementById(id).value,disabled:document.getElementById(id).disabled}));
   closeModal(true);openRackModal(rack.id,true);
   const correction=['rack-width','rack-depth'].map(id=>({value:document.getElementById(id).value,disabled:document.getElementById(id).disabled}));closeModal(true);
   rows.push({values,details,inputs,correction});
  }
  appState.racks[0]=JSON.parse(original);openRackModal();
  const defaults=['rack-width','rack-depth'].map(id=>document.getElementById(id).value);closeModal(true);renderContent();
  return {rows,defaults};
 });
 assert.deepEqual(dimensionCases.defaults,['600','600']);
 for(const [i,expected] of [['0',['','']],['1',['750','1000']],['2',['700','900']],['3',['800','900']],['4',['','']]]){
  const row=dimensionCases.rows[i];assert.deepEqual(row.inputs.map(x=>x.value),expected);assert.ok(row.inputs.every(x=>x.disabled));
  assert.deepEqual(row.correction.map(x=>x.value),expected);assert.ok(row.correction.every(x=>!x.disabled));
  for(const text of expected.map(x=>x?x+' mm':'Not Recorded'))assert.ok(row.details.some(d=>d.includes(text)),text);
 }
 await page.evaluate(()=>{activeRackTab='view';activeRackFace='rear';renderContent();document.querySelector('.rack-elev-scroll').scrollTop=120;document.querySelector('[data-action="print-rack-capacity-details"]').focus({preventScroll:true});});
 const selection=await page.evaluate(()=>({rack:selectedRackId,tab:activeRackTab,face:activeRackFace,windowY:scrollY,rackY:document.querySelector('.rack-elev-scroll').scrollTop}));
 await context.addInitScript(()=>{window.print=()=>{window.printCalls=(window.printCalls||0)+1;};});
 const originalPrint=await page.evaluate(()=>{
  const original=window.open;let html='',calls=0;
  window.open=()=>({document:{open(){},write(s){html=s;},close(){}},focus(){},print(){calls++;}});
  try{printRackElevation(appState.racks[0].id);}finally{window.open=original;}
  return {html,calls};
 });
 assert.equal(originalPrint.calls,1);
 await page.evaluate(()=>history.replaceState(null,'','?rack-print=same-tab'));
 const tabs=context.pages().length;
 for(let i=0;i<2;i++){
  await page.evaluate(()=>printRackElevation(appState.racks[0].id));
  await page.waitForFunction(()=>document.getElementById('rack-print-frame')?.contentWindow.printCalls===1);
  assert.equal(await page.locator('#rack-print-frame').count(),1);
  assert.equal(context.pages().length,tabs);
  await page.evaluate(()=>document.getElementById('rack-print-frame').contentWindow.dispatchEvent(new Event('afterprint')));
 }
 await page.evaluate(()=>document.getElementById('rack-print-frame').contentWindow.dispatchEvent(new Event('afterprint')));
 assert.deepEqual(await page.evaluate(()=>({rack:selectedRackId,tab:activeRackTab,face:activeRackFace,windowY:scrollY,rackY:document.querySelector('.rack-elev-scroll').scrollTop})),selection);
 assert.equal(await page.evaluate(()=>document.activeElement.dataset.action),'print-rack-capacity-details');
 const frame=page.frames().find(f=>f.url()==='about:srcdoc');
 const frameHtml=await page.locator('#rack-print-frame').getAttribute('srcdoc');
 const withoutDate=html=>html.replace(/Printed [^<]+/,'Printed DATE');assert.equal(withoutDate(frameHtml),withoutDate(originalPrint.html));
 const standalone=await context.newPage();await standalone.setViewportSize({width:800,height:1100});await standalone.setContent(originalPrint.html);
 await standalone.emulateMedia({media:'print'});await page.emulateMedia({media:'print'});
 const measure=()=>({font:getComputedStyle(document.body).font,margin:getComputedStyle(document.body).margin,sections:[...document.querySelectorAll('section')].map(e=>({heading:e.querySelector('h2').textContent,height:e.getBoundingClientRect().height,rows:e.querySelectorAll('tr').length,tableWidth:e.querySelector('table').getBoundingClientRect().width})),toolbar:getComputedStyle(document.querySelector('.print-actions')).display});
 const baseline=await standalone.evaluate(measure),trial=await frame.evaluate(measure);assert.deepEqual(trial,baseline);
 for(const format of ['A4','Letter'])await standalone.pdf({format,printBackground:true});
 await standalone.close();await page.emulateMedia({media:'screen'});
 const printCases=[];
 for(const height of [6,48]){
  const html=await page.evaluate(height=>{
   const rack={id:'trial-rack',name:'Fictional <Rack & Trial>',heightU:height,location:'Test Room'},saved={racks:appState.racks,devices:appState.devices,accessories:appState.rackAccessories};
   appState.racks=[rack];appState.devices=[{id:'trial-device',name:'Multi-U Device',rackId:rack.id,face:'front',rackUStart:2,rackUEnd:3}];
   appState.rackAccessories=[{id:'horizontal',name:'Horizontal Panel',type:'patch_panel',rackId:rack.id,face:'rear',startU:1,heightU:2},{id:'vertical',name:'Vertical PDU',type:'pdu_vertical',rackId:rack.id,face:'rear',startU:1,heightU:height,side:'right'}];
   try{printRackElevation(rack.id);return document.getElementById('rack-print-frame').srcdoc;}finally{appState.racks=saved.racks;appState.devices=saved.devices;appState.rackAccessories=saved.accessories;}
  },height);
  await page.waitForFunction(()=>document.getElementById('rack-print-frame')?.contentWindow.printCalls===1);
  const trialFrame=page.frames().find(f=>f.url()==='about:srcdoc');const printPage=await context.newPage();await printPage.setViewportSize({width:800,height:1100});await printPage.setContent(html);
  await printPage.emulateMedia({media:'print'});await page.emulateMedia({media:'print'});assert.deepEqual(await trialFrame.evaluate(measure),await printPage.evaluate(measure));
  const text=await trialFrame.locator('body').textContent();for(const name of ['Multi-U Device','Horizontal Panel','Vertical PDU'])assert.ok(text.includes(name));
  assert.equal(await trialFrame.locator('tr').count(),height*2);assert.equal(await trialFrame.locator('h1').textContent(),'Fictional <Rack & Trial>');
  for(const format of ['A4','Letter'])await printPage.pdf({format,printBackground:true});
  printCases.push({height,rows:height*2,identicalGeometry:true,frontRearAndAccessories:true,formats:['A4','Letter']});await printPage.close();await page.emulateMedia({media:'screen'});
 }

 await page.evaluate(()=>{document.getElementById('rack-print-frame').contentWindow.dispatchEvent(new Event('afterprint'));switchTab('devices');history.replaceState(null,'','/inventory');});
 assert.equal(await page.locator('#rack-print-frame').count(),0);
 const final=await page.evaluate(async()=>await(await fetch('/api/inventory/state')).json());
 for(const key of ['devices','subnets','racks','rackAccessories','ipAllocations','changeHistory'])assert.deepEqual(final[key],initial[key]);
 assert.deepEqual(errors,[]);
 
 console.log('Rack and Device forms: 24 form cases, dimensions, unchanged print document and isolated trial passed');
}

// Real Device/shelf saves use fictional records in the visual runner's isolated SQLite store.
async function verifyRackShelfAssociations({page,context,fixtureDirectory}){
 page.setDefaultTimeout(15000);const checks=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
 const state=async()=> (await context.request.get('https://127.0.0.1:8080/api/inventory/state')).json();
 const tab=async key=>page.locator('#device-form-tab-'+key).click();
 const open=async id=>{await page.evaluate(id=>openDeviceModal(id||null),id);await page.locator('#device-editor-form').waitFor({state:'visible'});};
 const save=async()=>{await page.locator('.device-editor-dialog .device-review-footer [type=submit]').click();await page.waitForFunction(()=>document.getElementById('modal-container').classList.contains('hidden'));};
 const check=label=>{checks.push(label);console.log('PASS: '+label);};
 const reservation=()=>JSON.parse(spawnSync('python3',['-c','import sqlite3,json,sys;print(json.dumps(sqlite3.connect(sys.argv[1]).execute("SELECT device_id,account_id,expires_at,base_revision FROM device_edit_reservations ORDER BY device_id").fetchall()))',path.join(fixtureDirectory,'inventory.sqlite3')],{encoding:'utf8'}).stdout);
 await page.setViewportSize({width:1440,height:950});await page.goto('https://127.0.0.1:8080/inventory');await page.locator('#app[aria-busy=false]').waitFor();await page.bringToFront();
 await page.evaluate(async()=>{for(const id of ['shelf-rack-a','shelf-rack-b']){if(!await nextRackBridge.save(id,{id,name:id==='shelf-rack-a'?'Fictional Rack A':'Fictional Rack B',heightU:42,location:'Server Room'}))throw Error('Fictional rack setup failed');}});
 await open();await page.locator('#dev-name').fill('Fictional shelf printer');await page.locator('#dev-type').selectOption('Printer');await page.locator('#dev-location').selectOption('Unknown');await page.locator('#dev-mount-type').selectOption('Tabletop / Shelf Mounted');await page.locator('#dev-shelf-rack').selectOption('shelf-rack-a');
 await tab('hardware');await page.locator('#dev-manufacturer-select').selectOption('__custom__');await page.locator('#dev-manufacturer-custom').fill('Fictional Maker');await page.locator('#dev-model-select').selectOption('__custom__');await page.locator('#dev-model-custom').fill('Fictional Model');await page.locator('#dev-serial').fill('FICTIONAL-331');
 await tab('notes');await page.locator('#dev-notes').fill('**Fictional shelf notes**');await tab('networking');await page.locator('#dev-block').selectOption('__unassigned__');await page.locator('#dev-subnet').selectOption('net-0');await page.locator('#dev-ip').fill('10.0.10.220');await page.locator('.device-review-footer [type=submit]').click();await page.waitForFunction(()=>document.activeElement.id==='dev-rack-shelf');assert.match(await page.locator('[data-device-editor-feedback]').innerText(),/Rack Shelf/i);
 check('Selecting a rack requires a real shelf and reveals/focuses General validation');
 const addShelf=async(name,u,cancel=false)=>{await page.locator('[data-action=create-rack-shelf-from-device]').click();await page.locator('#rack-accessory-form').waitFor();assert.equal(await page.locator('#rack-accessory-form [name=type]').inputValue(),'shelf');assert(await page.locator('#rack-accessory-form [name=type]').isDisabled());await page.locator('#rack-accessory-form [name=name]').fill(name);await page.locator('#rack-accessory-form [name=startU]').selectOption(String(u));if(cancel)await page.locator('#rack-accessory-form [data-action=close-modal]').click();else await page.locator('#rack-accessory-form [type=submit]').click();await page.locator('#device-editor-form').waitFor({state:'visible'});};
 await addShelf('Cancelled fictional shelf',10,true);assert.equal((await state()).rackAccessories.filter(a=>a.rackId==='shelf-rack-a').length,0);assert.equal(await page.locator('#dev-name').inputValue(),'Fictional shelf printer');await tab('notes');assert.equal(await page.locator('#dev-notes').inputValue(),'**Fictional shelf notes**');await tab('general');
 await addShelf('Fictional shelf A',10);const shelf=(await state()).rackAccessories.find(a=>a.name==='Fictional shelf A');assert.equal(await page.locator('#dev-rack-shelf').inputValue(),shelf.id);await tab('hardware');assert.equal(await page.locator('#dev-manufacturer').inputValue(),'Fictional Maker');assert.equal(await page.locator('#dev-model').inputValue(),'Fictional Model');await save();let stored=await state();const printer=stored.devices.find(d=>d.name==='Fictional shelf printer');assert.equal(printer.rackShelfAccessoryId,shelf.id);assert.equal(printer.rackId,'shelf-rack-a');assert.equal(printer.face,null);assert.equal(printer.rackUStart,null);assert.equal(printer.notes,'**Fictional shelf notes**');
 check('Existing Horizontal Accessory Cancel/Save preserves Device fields; shelf saves once without device U');
 await page.evaluate(id=>duplicateDevice(id),printer.id);await page.locator('#device-editor-form').waitFor({state:'visible'});assert.equal(await page.locator('#dev-mount-type').inputValue(),'Tabletop / Shelf Mounted');assert.equal(await page.locator('#dev-rack-shelf').inputValue(),shelf.id);assert.equal(await page.locator('#dev-name').inputValue(),'');await page.locator('#dev-type').selectOption('Router');await page.locator('#dev-name').fill('Fictional shelf router');await tab('networking');await page.locator('#dev-ip').fill('10.0.10.221');await save();const router=(await state()).devices.find(d=>d.name==='Fictional shelf router');assert.equal(router.rackShelfAccessoryId,shelf.id);assert.equal(router.rackUStart,null);
 check('Duplicate preserves the shelf classification/link and clears unique fields without finding a U slot');
 await open(printer.id);const held=reservation();await page.locator('#dev-name').fill('Fictional unsaved rename');await tab('notes');await page.locator('#dev-notes').fill('Unsaved draft survives shelf creation');await tab('general');
 await addShelf('Independent replacement shelf',20);assert.deepEqual(reservation(),held);const extra=(await state()).rackAccessories.find(a=>a.name==='Independent replacement shelf');assert(extra);await page.locator('.device-review-head [data-action=close-modal]').click();await page.locator('#discard-dialog [data-action=discard-device-form-changes]').click();stored=await state();assert.equal(stored.devices.find(d=>d.id===printer.id).name,'Fictional shelf printer');assert.equal(stored.devices.find(d=>d.id===printer.id).rackShelfAccessoryId,shelf.id);assert(stored.rackAccessories.some(a=>a.id===extra.id));
 check('Edit keeps the original five-minute reservation through quick-add; cancelling Device preserves the independent saved shelf');
 await page.evaluate(async()=>{const d=appState.devices.find(d=>d.name==='Hypervisor-01');Object.assign(d,{rackId:'shelf-rack-a',mountType:'Rack Mounted',face:'front',rackUStart:15,rackUEnd:16,rackUHeight:2});if(!await nextRackBridge.savePlacement(d.id))throw Error('Server placement failed');});
 const beforeMove=await state();assert.equal(await page.evaluate(()=>validateRackPlacement(null,'shelf-rack-a','front',11,11)),null);assert.match(await page.evaluate(()=>validateRackPlacement(null,'shelf-rack-a','front',10,10)),/accessory/);assert.match(await page.evaluate(()=>validateRackPlacement(null,'shelf-rack-a','front',15,15)),/device/);
 assert(await page.evaluate(id=>moveRackAccessoryToPosition(id,'shelf-rack-a',12),shelf.id));const afterMove=await state();for(const id of [printer.id,router.id]){assert.deepEqual(afterMove.devices.find(d=>d.id===id),beforeMove.devices.find(d=>d.id===id));assert.equal(afterMove.deviceRevisions[id],beforeMove.deviceRevisions[id]);}
 await page.evaluate(id=>openDeviceDetailView(id),printer.id);await page.locator('#device-details-tab-location').click();assert.match(await page.locator('.device-details-dialog').innerText(),/Fictional Rack A · Shelf U12 \(Front\)/);assert.equal(await page.locator('.device-details-dialog [data-action=locate-device-in-rack]').count(),0);await page.evaluate(()=>closeModal(true));
 check('Shelf movement preserves both device records/revisions; Details derives current U; real 2U server collisions remain');
 await page.evaluate(id=>requestRackAccessoryDeletion(id),shelf.id);await page.locator('#rack-shelf-removal-form').waitFor();assert.equal(await page.locator('[data-shelf-device-choice]').count(),2);await page.locator('#rack-shelf-removal-form [data-action=close-modal]').click();assert((await state()).rackAccessories.some(a=>a.id===shelf.id));
 await page.evaluate(id=>requestRackAccessoryDeletion(id),shelf.id);await page.locator('#rack-shelf-removal-form').waitFor();const choices=page.locator('[data-shelf-device-choice]');await choices.nth(0).selectOption('shelf:'+extra.id);await choices.nth(1).selectOption('retire');const beforeFailure=await state();await context.route('**/api/inventory/rack-shelves/remove',r=>r.fulfill({status:500,contentType:'application/json',body:JSON.stringify({error:'Fictional atomic removal failure'})}));await page.locator('#rack-shelf-removal-form [type=submit]').click();await page.waitForFunction(()=>document.querySelector('#rack-shelf-removal-form [role=alert]')?.textContent==='Fictional atomic removal failure');assert.deepEqual((await state()).devices,beforeFailure.devices);assert.deepEqual((await state()).rackAccessories,beforeFailure.rackAccessories);await context.unroute('**/api/inventory/rack-shelves/remove');await page.locator('#rack-shelf-removal-form [type=submit]').click();await page.waitForFunction(()=>document.getElementById('modal-container').classList.contains('hidden'));stored=await state();assert(!stored.rackAccessories.some(a=>a.id===shelf.id));assert.equal(stored.devices.find(d=>d.id===printer.id).rackShelfAccessoryId,extra.id);assert.equal(stored.devices.find(d=>d.id===router.id).status,'Retired');assert.equal(stored.devices.find(d=>d.id===router.id).rackId,'');
 check('Linked-shelf Cancel/failure preserves records and choices; explicit reassign/Retired saves together');
 // Use the review's replacement action deliberately across racks, with the existing editor.
 await page.evaluate(id=>requestRackAccessoryDeletion(id),extra.id);await page.locator('#rack-shelf-removal-form').waitFor();await page.locator('[data-shelf-target-rack]').selectOption('shelf-rack-b');await page.locator('[data-add-replacement-shelf]').click();await page.locator('#rack-accessory-form [name=name]').fill('Explicit cross-rack replacement');await page.locator('#rack-accessory-form [name=startU]').selectOption('8');await page.locator('#rack-accessory-form [type=submit]').click();await page.locator('#rack-shelf-removal-form').waitFor();const destination=(await state()).rackAccessories.find(a=>a.name==='Explicit cross-rack replacement');assert.equal(destination.rackId,'shelf-rack-b');assert.equal(await page.locator('[data-shelf-device-choice]').inputValue(),'shelf:'+destination.id);await page.locator('#rack-shelf-removal-form [type=submit]').click();await page.waitForFunction(()=>document.getElementById('modal-container').classList.contains('hidden'));assert.equal((await state()).devices.find(d=>d.id===printer.id).rackId,'shelf-rack-b');
 check('Review creates and explicitly selects a replacement in another rack using the original accessory editor');

 for(const [width,height]of [[1440,950],[1366,600],[390,844],[320,568]])for(const theme of ['light','dark']){await page.setViewportSize({width,height});await page.evaluate(theme=>document.documentElement.classList.toggle('dark',theme==='dark'),theme);await open(printer.id);const box=await page.locator('.device-editor-dialog').boundingBox();assert(box.y+box.height<=height+1);await page.locator('#dev-rack-shelf').scrollIntoViewIfNeeded();await page.locator('[data-action=create-rack-shelf-from-device]').click();assert(await page.locator('#rack-accessory-form').isVisible());await page.locator('#rack-accessory-form [type=submit]').scrollIntoViewIfNeeded();assert(await page.locator('#rack-accessory-form [type=submit]').isVisible());await page.locator('#rack-accessory-form [data-action=close-modal]').click();await page.evaluate(()=>closeModal(true));}
 const roundTrip=await page.evaluate(()=>{const exported=JSON.parse(JSON.stringify(createInventoryBackup())),restored=validateAndNormaliseBackupForImport(exported);return {before:appState.devices.filter(d=>d.name.startsWith('Fictional ')),after:restored.devices.filter(d=>d.name.startsWith('Fictional ')),shelvesBefore:appState.rackAccessories,shelvesAfter:restored.rackAccessories};});assert.deepEqual(roundTrip.after,roundTrip.before);assert.deepEqual(roundTrip.shelvesAfter,roundTrip.shelvesBefore);
 check('Existing JSON backup export and complete import review preserve shelf links, retired records and contextual software selections');
 assert.deepEqual(errors,[]);console.log('Rack shelf browser checks completed.');
}

module.exports={verifyRackDimensionsAndEditorActions,verifyRackLocationDefaults,verifyRackPrintAndForms,verifyRackShelfAssociations};
