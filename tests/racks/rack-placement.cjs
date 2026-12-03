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

"use strict";

"use strict";

async function verifyRackFormsAndMovement(session) {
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
    subnetId = sub.subnets.find(x => x.name === 'Browser Network').id;
  await modal(page, 'openRackModal');
  const approvedRackForm = page.locator('#modal-content .rack-modal');
  await approvedRackForm.waitFor();
  assert.ok(await approvedRackForm.locator('.rack-modal-top h2').getByText('Add Network Rack Enclosure', {
    exact: true
  }).isVisible(), 'Draft 04 Add Rack dialog must use the original approved modal header');
  assert.equal(await approvedRackForm.locator('.rack-form-grid > .rack-field').count(), 6, 'The approved form must contain six original Rack identity/dimension fields');
  assert.equal(await approvedRackForm.locator('form[data-form-action="rack"] [required]#rack-name').count(), 1, 'The approved Rack Name field must retain native required validation');
  assert.equal(await approvedRackForm.locator('.rack-form-actions button').count(), 2, 'The approved Rack modal must retain Cancel and Save actions');
  await page.locator('#rack-name').fill('Browser Rack');
  await page.locator('form[data-form-action="rack"] button[type="submit"]').click();
  await persisted(page, s => s.racks.some(x => x.name === 'Browser Rack'), 'Rack');
  await page.waitForFunction(() => document.querySelector('#modal-container')?.classList.contains('hidden'));
  console.log('Rack form passed');

  // Approved Rack Inventory Draft 04 cards must show saved rack metadata.
  await page.locator('#sidebar [data-action="tab-racks"]').click();
  await page.locator('#main-content .section-page-header [data-action="select-rack-section"][data-section-tab="inventory"]').click();
  const newRackCard = page.locator('#main-content [data-v13-rack-row][data-action="v13-open-rack"]').filter({
    hasText: 'Browser Rack'
  });
  await newRackCard.waitFor();
  assert.ok(await newRackCard.getByText('View Rack Elevation', {
    exact: true
  }).isVisible(), 'Approved Rack Inventory card action must be retained');
  assert.ok(await newRackCard.locator('.iconwrap.orange').isVisible(), 'The approved Rack Inventory card icon must appear');
  assert.ok((await newRackCard.locator('.rack-small').first().textContent()).includes('U'), 'Rack Inventory must show the actual rack height');
  await newRackCard.click();
  const rackDetail = page.locator('#main-content .rack-workspace');
  await rackDetail.waitFor();

  // Draft 04 rack detail is the approved markup, with live elevation/actions.
  const approvedElevation = rackDetail.locator('.rack-detail-workspace .rack-elev-panel');
  assert.ok(await approvedElevation.isVisible(), 'Rack View must render the original approved elevation panel');
  assert.ok(await approvedElevation.locator('#rack-elev-scroll.rack-elev-scroll').isVisible(), 'The approved elevation must have its own scroll container');
  assert.equal(await approvedElevation.locator('.rack-elevation .rack-side-rail').count(), 2, 'Both approved L/R 0U rails must be present');
  assert.equal(await approvedElevation.locator('.rack-elevation .rack-slot-group .rack-empty').count(), Number(await page.evaluate(() => appState.racks.find(r => r.name === 'Browser Rack')?.heightU || 0)), 'An empty rack must expose every U through approved Place Here buttons');
  // Draft 04 uses one Placement Type form, not separate legacy action tabs.
  await page.evaluate(() => openRackSlotPlacementDialog(appState.racks.find(r => r.name === 'Browser Rack').id, 1));
  const approvedPlacement = page.locator('#modal-content .rack-modal');
  await approvedPlacement.waitFor();
  assert.ok(await approvedPlacement.locator('.rack-modal-top h2').getByText('Place Device / Horizontal Accessory at U1', {
    exact: true
  }).isVisible(), 'Clicked rack U must open the approved Draft 04 placement header');
  assert.equal(await approvedPlacement.locator('#rack-placement-form .rack-form-grid #place-item-type').count(), 1, 'Approved equipment placement must use its original Placement Type selector');
  assert.equal(await approvedPlacement.locator('#rack-placement-form #assign-face').count(), 1);
  assert.equal(await approvedPlacement.locator('#rack-placement-form #assign-u-start').count(), 1);
  await approvedPlacement.locator('#place-item-type').selectOption('accessory');
  assert.ok(await approvedPlacement.locator('#place-accessory-field').isVisible(), 'Horizontal accessory choice must appear within the same approved placement form');
  assert.ok(await approvedPlacement.locator('#place-port-field').isVisible(), 'Saved patch-panel port options must remain available');
  assert.ok(await approvedPlacement.locator('#place-device-field').isHidden(), 'Device selector must hide when placing a horizontal accessory');
  await approvedPlacement.locator('#place-item-type').selectOption('device');
  assert.ok(await approvedPlacement.locator('#place-device-field').isVisible(), 'Original placement selector must restore the device fields');
  await page.setViewportSize({
    width: 420,
    height: 900
  });
  assert.equal(await approvedPlacement.locator('.rack-form-grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 1, 'Draft 04 placement form must stack on narrow screens');
  await page.evaluate(() => closeModal(true));
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  assert.equal(await rackDetail.locator('.rack-aside > .rack-card.pad').count(), 3, 'Draft 04 must have capacity, available positions and opposite-face cards');
  assert.equal(await rackDetail.locator('.rack-height-picker button').count(), 4, 'Approved Rack View has 1–4U height-selection controls');
  await page.setViewportSize({
    width: 420,
    height: 900
  });
  assert.equal(await rackDetail.locator('.rack-detail-workspace').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 1, 'The approved rack detail must stack on mobile');
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  assert.ok(await rackDetail.locator('.rack-detail-bar .rack-detail-title h2').getByText('Browser Rack', {
    exact: true
  }).isVisible(), 'Approved Draft 04 must display the selected rack name in the detail header');
  assert.ok(await rackDetail.locator('.rack-detail-bar [data-action="v13-back-rack-inventory"]').isVisible(), 'Approved Rack Detail must have a working Back to Rack Inventory action');
  assert.ok(await rackDetail.locator('.rack-detail-bar [data-action="print-rack-capacity-details"]').isVisible(), 'Approved Rack Detail must keep the existing Print / PDF action');
  assert.equal(await rackDetail.locator('.rack-subtabs [data-action="select-rack-tab"]').count(), 3, 'Approved Rack Detail must retain Rack View, Equipment and Rack Settings tabs');
  assert.ok(await approvedElevation.locator('.rack-elev-top .rack-face-control [data-action="rack-face-front"]').isVisible(), 'The approved front/rear control must be available in the rack elevation');
  await rackDetail.locator('[data-action="select-rack-tab"][data-tab="equipment"]').click();
  await page.waitForFunction(() => activeRackTab === 'equipment' && !!document.querySelector('.rack-workspace section[aria-label="Mounted equipment"]:not(.hidden)'), null, {
    timeout: 10000
  });
  assert.ok(await rackDetail.locator('section[aria-label="Mounted equipment"]').isVisible(), 'Equipment remains available without changing the approved placement logic');
  assert.ok(await rackDetail.locator('section[aria-label="Mounted equipment"] > .rack-card.pad').isVisible(), 'Equipment must use the original approved card frame');
  assert.equal(await rackDetail.locator('section[aria-label="Mounted equipment"] .rack-table').count(), 2, 'Draft 04 has separate accessories and mounted-device tables');
  await rackDetail.locator('[data-action="select-rack-tab"][data-tab="settings"]').click();
  await page.waitForFunction(() => activeRackTab === 'settings' && !!document.querySelector('.rack-workspace section[aria-label="Rack settings"]:not(.hidden)'), null, {
    timeout: 10000
  });
  assert.ok(await rackDetail.locator('section[aria-label="Rack settings"]').isVisible(), 'Rack Settings must remain accessible from the selected rack');
  assert.equal(await rackDetail.locator('section[aria-label="Rack settings"] .rack-editor-grid .rack-editor-field').count(), 8, 'Draft 04 Rack Settings must show eight original rack specification tiles');
  assert.equal(await rackDetail.locator('section[aria-label="Rack settings"] .rack-editor-actions button').count(), 3, 'Edit, correct specifications and delete actions must remain protected and available');
  await rackDetail.locator('section[aria-label="Rack settings"] [data-action="edit-rack"]').click();
  await approvedRackForm.waitFor();
  assert.ok(await approvedRackForm.locator('.rack-modal-top h2').getByText('Edit Network Rack', {
    exact: true
  }).isVisible(), 'Approved Draft 04 Edit Rack form must use the same modal structure');
  assert.equal(await approvedRackForm.locator('#rack-height').isDisabled(), true, 'The normal Edit Rack form must keep physical dimensions locked');
  await approvedRackForm.locator('[data-action="close-modal"]').click();
  await page.waitForFunction(() => document.querySelector('#modal-container')?.classList.contains('hidden'));
  await rackDetail.locator('.rack-subtabs [data-action="select-rack-tab"][data-tab="view"]').click();
  await page.waitForFunction(() => activeRackTab === 'view' && !!document.querySelector('.rack-workspace section[aria-label="Visual rack view"]:not(.hidden)'), null, {
    timeout: 10000
  });
  assert.ok(await rackDetail.locator('.rack-elevation').isVisible(), 'The existing rack elevation must be preserved under the approved tabs');
  await rackDetail.locator('[data-action="v13-back-rack-inventory"]').click();
  assert.ok(await page.locator('#main-content [data-v13-rack-row]').filter({
    hasText: 'Browser Rack'
  }).isVisible(), 'Back to Rack Inventory must return to the saved rack directory');
  // The approved Accessories directory opens the protected Equipment tab.
  await page.locator('#main-content .section-page-header [data-action="select-rack-section"][data-section-tab="accessories"]').click();
  const accessoryDirectory = page.locator('#main-content #rack-accessory-root .rack-directory');
  await accessoryDirectory.waitFor();
  const accessoryCard = accessoryDirectory.locator('.rack-directory-item[data-action="v13-open-rack-accessories"]').filter({
    hasText: 'Browser Rack'
  });
  assert.ok(await accessoryCard.isVisible(), 'Rack Accessories must use approved directory cards');
  assert.ok(await accessoryCard.getByText('Manage Accessories in Rack', {
    exact: true
  }).isVisible(), 'The approved accessory card action must be retained');
  await accessoryCard.click();
  await page.waitForFunction(() => v13RackSection === 'inventory' && v13RackDetailOpen && activeRackTab === 'equipment');
  assert.ok(await page.locator('.rack-workspace section[aria-label="Mounted equipment"]').isVisible(), 'Selecting approved accessory card must open real rack equipment management');
  await page.locator('#sidebar [data-action="tab-dashboard"]').click();
  console.log('Approved Rack Detail header, tabs and back-navigation passed');

  // Published rack placement and accessory forms persist through central SQLite.
  const rackId = (await state(page)).racks.find(r => r.name === 'Browser Rack').id;
  await modal(page, 'openDeviceModal');
  await page.locator('#dev-name').fill('rack-switch');
  await page.locator('#dev-type').selectOption('Switch');
  await page.locator('#dev-mount-type').selectOption('Rack Mounted');
  await page.locator('#dev-location').selectOption('Unknown');
  await page.locator('#dev-rack-id').selectOption(rackId);
  await page.locator('#dev-rack-face').selectOption('front');
  await page.locator('#dev-rack-height').fill('1');
  await page.locator('#dev-rack-u').selectOption('5');
  await page.getByRole('tab', {
    name: 'Networking'
  }).click();
  await page.locator('#dev-block').selectOption('__unassigned__');
  await page.locator('#dev-subnet').selectOption(subnetId);
  await page.locator('#dev-ip').fill('10.64.20.11');
  await page.locator('button[type="submit"][form="device-editor-form"]').click();
  const switchState = await persisted(page, s => s.devices.some(d => d.name === 'rack-switch' && d.rackId === rackId && Number(d.rackUStart) === 5), 'Rack-mounted device creation');
  const rackSwitch = switchState.devices.find(d => d.name === 'rack-switch');
  assert.equal(switchState.ipAllocations['10.64.20.11'].deviceId, rackSwitch.id);
  await page.waitForFunction(() => document.querySelector('#modal-container')?.classList.contains('hidden'));
  // Save a real mounted-device move using the Draft 04 combined placement form.
  await page.evaluate(id => openRackSlotPlacementDialog(id, 6, 'device'), rackId);
  const savedPlacement = page.locator('#rack-placement-form');
  await savedPlacement.locator('#assign-device-id').selectOption(rackSwitch.id);
  await savedPlacement.locator('#assign-face').selectOption('front');
  await savedPlacement.locator('#assign-u-start').selectOption('6');
  assert.equal(await savedPlacement.locator('#place-height').isDisabled(), true, 'Device height must be determined by the inventory record, not edited independently');
  await savedPlacement.locator('button[type="submit"]').click();
  await persisted(page, s => s.devices.some(d => d.id === rackSwitch.id && d.rackId === rackId && Number(d.rackUStart) === 6), 'Draft 04 rack device move');
  await page.waitForFunction(() => document.querySelector('#modal-container')?.classList.contains('hidden'));

  // The original combined form also saves horizontal accessories to SQLite.
  await page.evaluate(id => openRackSlotPlacementDialog(id, 3, 'accessory'), rackId);
  const savedAccessoryPlacement = page.locator('#rack-placement-form');
  assert.equal(await savedAccessoryPlacement.locator('#place-item-type').inputValue(), 'accessory');
  await savedAccessoryPlacement.locator('#place-accessory-type').selectOption('patch');
  await savedAccessoryPlacement.locator('#place-accessory-name-input').fill('Browser Patch Panel');
  await savedAccessoryPlacement.locator('#place-height').fill('1');
  await savedAccessoryPlacement.locator('#place-height').blur();
  await savedAccessoryPlacement.locator('#assign-u-start').selectOption('3');
  await savedAccessoryPlacement.locator('#place-port-count').selectOption('24');
  await savedAccessoryPlacement.locator('button[type="submit"]').click();
  await persisted(page, s => s.rackAccessories.some(a => a.name === 'Browser Patch Panel' && a.type === 'patch' && Number(a.portCount) === 24 && a.rackId === rackId && Number(a.startU) === 3), 'Draft 04 horizontal rack accessory');
  await page.waitForFunction(() => document.querySelector('#modal-container')?.classList.contains('hidden'));

  // Existing accessory editing must remain connected after the new placement flow.
  const savedPatch = (await state(page)).rackAccessories.find(a => a.name === 'Browser Patch Panel');
  await page.evaluate(({
    id,
    accessoryId
  }) => openRackAccessoryEditor(id, 3, accessoryId), {
    id: rackId,
    accessoryId: savedPatch.id
  });
  const rackAccessoryModal = page.locator('#modal-content .rack-modal.accessory-modal');
  assert.ok(await rackAccessoryModal.locator('.rack-modal-top h2').getByText('Edit Horizontal Accessory Placement', {
    exact: true
  }).isVisible(), 'Editing a saved horizontal accessory must use the Draft 04 modal header');
  assert.ok((await rackAccessoryModal.locator('.rack-form-grid > .rack-field').count()) >= 6, 'The saved accessory editor must retain the approved form grid');
  assert.equal(await rackAccessoryModal.locator('#rack-accessory-form [name="name"]').inputValue(), 'Browser Patch Panel', 'Accessory editing must load existing saved data');
  await page.evaluate(() => closeModal(true));
  await page.evaluate(id => {
    selectedRackAccessoryType = 'pdu_vertical';
    openRackAccessoryEditor(id, 1);
  }, rackId);
  assert.ok(await page.locator('#modal-content .rack-modal-top h2').getByText('Add Vertical 0U Accessory', {
    exact: true
  }).isVisible(), '0U editor must use the approved dedicated vertical accessory modal');
  assert.ok(await page.locator('#rack-accessory-form #rack-side-field').isVisible(), 'The original left/right 0U rail selector must remain visible');
  await page.locator('#rack-accessory-form [name="type"]').selectOption('pdu_vertical');
  await page.locator('#rack-accessory-form [name="name"]').fill('Browser Vertical PDU');
  await page.locator('#rack-accessory-form [name="side"]').selectOption('left');
  await page.locator('#rack-accessory-form [name="heightU"]').fill('5');
  await page.locator('#rack-accessory-form [name="heightU"]').blur();
  await page.locator('#rack-accessory-form [name="startU"]').selectOption('1');
  await page.locator('#rack-accessory-form button[type="submit"]').click();
  await persisted(page, s => s.rackAccessories.some(a => a.name === 'Browser Vertical PDU' && a.side === 'left' && a.type === 'pdu_vertical'), 'Rack vertical accessory');
  await page.reload();
  await page.locator('#app .header-account').waitFor();
  const rackSaved = await state(page);
  assert.equal(rackSaved.devices.find(d => d.id === rackSwitch.id).rackId, rackId);
  assert.equal(rackSaved.rackAccessories.length, 2);
  await page.locator('#sidebar [data-action="tab-racks"]').click();
  const rackSection = tab => page.locator(`#main-content .section-page-header [data-action="select-rack-section"][data-section-tab="${tab}"]`);
  await rackSection('overview').click();
  await checkRackOverview(page, ['1', `${rackSaved.racks.find(r => r.id === rackId).heightU}U`, '1', '2'], 2);
  await rackSection('inventory').click();
  await rackSection('accessories').click();
  await rackSection('overview').click();
  assert.equal(await page.locator('.racks-panel[data-panel="overview"] > .rack-subtabs [aria-pressed="true"]').getAttribute('data-tab'), 'locations', 'Rack Overview retains its selected subtab');
  assert.deepEqual(await state(page), rackSaved, 'Rack Overview navigation must preserve saved records');
  await rackSection('accessories').click();
  const savedAccessoryCard = page.locator('#rack-accessory-root .rack-directory-item').filter({
    hasText: 'Browser Rack'
  });
  assert.ok(await savedAccessoryCard.getByText('2 accessories · 1 vertical 0U rails', {
    exact: true
  }).isVisible(), 'Approved Rack Accessories directory must reflect saved accessories and 0U rails');
  console.log('Rack device placement, patch panel and vertical PDU persisted after reload');

  // Preserve the front/rear rack view and its printable elevations.
  await page.locator('#sidebar [data-action="tab-racks"]').click();
  await page.locator('#main-content .section-page-header [data-action="select-rack-section"][data-section-tab="inventory"]').click();
  await page.locator('[data-action="v13-open-rack"][data-id="' + rackId + '"]').click();
  await page.locator('.rack-elevation [data-rack-device="' + rackSwitch.id + '"]').waitFor();
  // The Rack View and Equipment tabs each retain their own face control.
  // Scope the navigation assertion to the visible elevation toolbar.
  const rackElevationFaces = page.locator('#main-content .rack-elev-top .rack-face-control');
  await rackElevationFaces.locator('[data-action="rack-face-rear"]').click();
  await page.waitForFunction(() => document.querySelector('#main-content .rack-elev-top .rack-face-control [data-action="rack-face-rear"]')?.getAttribute('aria-pressed') === 'true', null, {
    timeout: 5000
  });
  assert.equal(await rackElevationFaces.locator('[data-action="rack-face-rear"]').getAttribute('aria-pressed'), 'true');
  assert.ok(await page.locator('[aria-label="Side orientation as viewed from rear face"]').isVisible());
  assert.equal(await page.locator('.rack-elevation [data-rack-device]').count(), 0, 'A front-mounted switch must not appear on the rear face');
  await rackElevationFaces.locator('[data-action="rack-face-front"]').click();
  await page.waitForFunction(() => document.querySelector('#main-content .rack-elev-top .rack-face-control [data-action="rack-face-front"]')?.getAttribute('aria-pressed') === 'true', null, {
    timeout: 5000
  });
  assert.equal(await rackElevationFaces.locator('[data-action="rack-face-front"]').getAttribute('aria-pressed'), 'true');
  await page.locator('.rack-elevation [data-rack-device="' + rackSwitch.id + '"]').waitFor();
  assert.ok(await page.locator('[aria-label="Side orientation as viewed from front face"]').isVisible());
  // Dispatch real HTML5 drag events through the mounted DOM and verify central saves.
  async function dragRackItem(sourceSelector, targetSelector, vertical = false) {
    await page.evaluate(({
      sourceSelector,
      targetSelector,
      vertical
    }) => {
      const source = document.querySelector(sourceSelector),
        target = document.querySelector(targetSelector);
      if (!source || !target || !source.draggable) throw Error('Rack drag surface is unavailable');
      const transfer = new DataTransfer(),
        start = source.getBoundingClientRect(),
        end = target.getBoundingClientRect();
      const point = {
        clientX: end.x + end.width / 2,
        clientY: vertical ? end.bottom - end.height * 2.5 / 42 : end.y + end.height / 2
      };
      source.dispatchEvent(new DragEvent('dragstart', {
        bubbles: true,
        dataTransfer: transfer,
        clientX: start.x + start.width / 2,
        clientY: start.y + start.height / 2
      }));
      target.dispatchEvent(new DragEvent('dragover', {
        bubbles: true,
        cancelable: true,
        dataTransfer: transfer,
        ...point
      }));
      target.dispatchEvent(new DragEvent('drop', {
        bubbles: true,
        cancelable: true,
        dataTransfer: transfer,
        ...point
      }));
      source.dispatchEvent(new DragEvent('dragend', {
        bubbles: true,
        dataTransfer: transfer,
        ...point
      }));
    }, {
      sourceSelector,
      targetSelector,
      vertical
    });
  }
  const draggedDevice = '[data-rack-device="' + rackSwitch.id + '"]';
  await dragRackItem(draggedDevice, '[data-rack-drop-u="10"]');
  await persisted(page, s => Number(s.devices.find(d => d.id === rackSwitch.id).rackUStart) === 10, 'Device drag to U10');
  await page.waitForSelector(draggedDevice + '[data-rack-drop-u="10"]');
  await dragRackItem(draggedDevice, '[data-rack-drop-u="3"]');
  assert.equal(Number((await state(page)).devices.find(d => d.id === rackSwitch.id).rackUStart), 10, 'A drag onto an occupied rack position must not change persisted placement');
  await dragRackItem(draggedDevice, '[data-rack-drop-u="6"]');
  await persisted(page, s => Number(s.devices.find(d => d.id === rackSwitch.id).rackUStart) === 6, 'Device drag back to U6');
  const draggedPatch = '[data-rack-accessory="' + savedPatch.id + '"]';
  await dragRackItem(draggedPatch, '[data-rack-drop-u="4"]');
  await persisted(page, s => Number(s.rackAccessories.find(a => a.id === savedPatch.id).startU) === 4, 'Horizontal accessory drag');
  await page.waitForSelector(draggedPatch + '[data-rack-drop-u="4"]');
  await dragRackItem(draggedPatch, '[data-rack-drop-u="3"]');
  await persisted(page, s => Number(s.rackAccessories.find(a => a.id === savedPatch.id).startU) === 3, 'Horizontal accessory drag back');
  const verticalAccessory = (await state(page)).rackAccessories.find(a => a.name === 'Browser Vertical PDU');
  await dragRackItem('[data-vertical-accessory="' + verticalAccessory.id + '"]', '.vertical-rack-accessory-rail[data-side="right"]', true);
  await persisted(page, s => s.rackAccessories.find(a => a.id === verticalAccessory.id).side === 'right', 'Vertical accessory drag to right rail');
  await page.locator('.vertical-rack-accessory-rail[data-side="right"] [data-vertical-accessory="' + verticalAccessory.id + '"]').waitFor();
  await dragRackItem('[data-vertical-accessory="' + verticalAccessory.id + '"]', '.vertical-rack-accessory-rail[data-side="left"]', true);
  await persisted(page, s => s.rackAccessories.find(a => a.id === verticalAccessory.id).side === 'left', 'Vertical accessory drag back to left rail');
  await page.locator('.vertical-rack-accessory-rail[data-side="left"] [data-vertical-accessory="' + verticalAccessory.id + '"]').waitFor();
  console.log('Rack device, horizontal accessory and L/R 0U HTML5 drag handlers, collision rejection and SQLite saves passed');

  // Exercise the real print action, capturing its HTML without invoking the system print dialog.
  await page.evaluate(() => {
    window.__rackPrintMarkup = '';
    window.__rackOriginalOpen = window.open;
    window.open = () => ({
      document: {
        open() {},
        write(html) {
          window.__rackPrintMarkup = html;
        },
        close() {}
      },
      focus() {},
      print() {}
    });
  });
  let rackPrintMarkup = '';
  try {
    await page.locator('#main-content .rack-detail-bar [data-action="print-rack-capacity-details"]').click();
    rackPrintMarkup = await page.evaluate(() => window.__rackPrintMarkup);
  } finally {
    await page.evaluate(() => {
      window.open = window.__rackOriginalOpen;
      delete window.__rackOriginalOpen;
      delete window.__rackPrintMarkup;
    });
  }
  for (const label of ['Front elevation', 'Rear elevation', 'Vertical rail accessories (0U)', 'rack-switch', 'Browser Patch Panel', 'Browser Vertical PDU']) {
    assert.ok(rackPrintMarkup.includes(label), 'Rack print view is missing ' + label);
  }
  console.log('Rack front/rear view, L/R markers and printable elevations passed');
}

"use strict";

"use strict";

async function verifyRackPreviewAndRemoval(session) {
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
    address,
    python: py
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
    errors,
    fixtureDirectory
  } = session;
  const out = tmp,
    folder = tmp,
    output = tmp,
    database = path.join(tmp, 'inventory.sqlite3');
  const results = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.evaluate(async () => {
    const session = await (await fetch('/api/session')).json();
    for (const face of ['front', 'rear']) for (const record of [{
      id: 'horizontal-' + face,
      name: 'Fictional Panel',
      type: 'blank',
      heightU: 2,
      startU: 30,
      rackId: 'rack-0',
      face
    }, {
      id: 'vertical-' + face,
      name: 'Fictional 0U',
      type: 'pdu_vertical',
      heightU: 8,
      startU: 10,
      rackId: 'rack-0',
      face,
      side: 'left'
    }, {
      id: 'right-' + face,
      name: 'Fictional Right PDU',
      type: 'pdu_vertical',
      heightU: 4,
      startU: 26,
      rackId: 'rack-0',
      face,
      side: 'right'
    }, {
      id: 'blocker-' + face,
      name: 'Fictional Rail Blocker',
      type: 'cable_vertical',
      heightU: 8,
      startU: 30,
      rackId: 'rack-0',
      face,
      side: 'left'
    }]) {
      const response = await fetch('/api/inventory/record/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': session.csrf_token
        },
        body: JSON.stringify({
          collection: 'rackAccessories',
          id: record.id,
          record
        })
      });
      assertResponse(response);
    }
    function assertResponse(response) {
      if (!response.ok) throw Error('Unable to seed fictional rack accessory');
    }
  });
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.addStyleTag({
    content: '*,*::before,*::after{animation:none!important;transition:none!important}'
  });
  for (const [width, height] of [[1440, 950], [1280, 800], [390, 844], [320, 700]]) for (const dark of [false, true]) for (const face of ['front', 'rear']) {
    await page.setViewportSize({
      width,
      height
    });
    await page.evaluate(({
      dark,
      face
    }) => {
      caffootSetTheme(dark ? 'dark' : 'light');
      switchTab('racks');
      selectedRackId = 'rack-0';
      activeRackFace = face;
      v13RackSection = 'inventory';
      v13RackDetailOpen = true;
      renderContent();
    }, {
      dark,
      face
    });
    const rails = await page.evaluate(() => {
      const grid = document.querySelector('[data-rack-u-grid]').getBoundingClientRect();
      return [...document.querySelectorAll('.rack-side-rail')].map(rail => {
        const box = rail.getBoundingClientRect(),
          style = getComputedStyle(rail);
        return {
          side: rail.dataset.side,
          label: rail.getAttribute('aria-label'),
          width: box.width,
          height: box.height,
          top: box.top - grid.top,
          background: style.backgroundImage,
          border: rail.dataset.side === 'left' ? style.borderRightColor : style.borderLeftColor,
          rows: [...document.querySelector('[data-rack-u-grid]').children].map(row => {
            const r = row.getBoundingClientRect();
            return {
              top: r.top - box.top,
              height: r.height,
              u: Number(row.dataset.rackDropU)
            };
          }),
          occupied: [...rail.querySelectorAll('[data-vertical-accessory]')].map(item => {
            const r = item.getBoundingClientRect(),
              s = getComputedStyle(item);
            return {
              id: item.dataset.verticalAccessory,
              top: r.top - box.top,
              height: r.height,
              colour: s.backgroundColor
            };
          })
        };
      });
    });
    assert.deepEqual(rails.map(r => r.side), ['left', 'right']);
    for (const rail of rails) {
      assert.match(rail.label, new RegExp(face + ' face'));
      assert.equal(rail.width, width <= 700 ? 23 : 29);
      assert.equal(rail.top, 0);
      assert.equal(rail.height, 42 * 40);
      assert.equal(rail.border, 'rgb(100, 116, 139)');
      assert.equal(rail.background, 'repeating-linear-gradient(rgb(51, 65, 85) 0px, rgb(51, 65, 85) 38px, rgb(71, 85, 105) 38px, rgb(71, 85, 105) 40px)');
      for (const row of rail.rows) {
        assert.equal(row.top, (42 - row.u) * 40);
        assert.equal(row.height % 40, 0);
      }
      assert.ok(rail.rows.some(row => row.height === 80), 'Multi-U equipment retains aligned boundaries');
      for (const item of rail.occupied) {
        const record = await page.evaluate(id => appState.rackAccessories.find(a => a.id === id), item.id);
        assert.equal(item.top, (42 - record.startU - record.heightU + 1) * 40);
        assert.equal(item.height, record.heightU * 40);
        assert.equal(item.colour, record.type === 'cable_vertical' ? 'rgb(88, 98, 110)' : 'rgb(57, 101, 138)');
      }
      const add = page.locator('.rack-side-rail[data-side="' + rail.side + '"] .rail-add');
      await add.hover({
        position: {
          x: 10,
          y: 5
        }
      });
      assert.deepEqual(await add.evaluate(el => ({
        hover: el.matches(':hover'),
        fill: getComputedStyle(el).backgroundColor,
        pattern: getComputedStyle(el.parentElement).backgroundImage
      })), {
        hover: true,
        fill: 'rgba(50, 70, 93, 0.2)',
        pattern: rail.background
      });
    }
    const rackWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    if (width >= 390) assert.ok(rackWidth <= width);
    const preview = await page.evaluate(face => {
      const pane = document.querySelector('[data-rack-scroll]');
      pane.scrollTop = 700;
      const dispatch = (el, type, y, dt) => el.dispatchEvent(new DragEvent(type, {
        bubbles: true,
        cancelable: true,
        dataTransfer: dt,
        clientX: el.getBoundingClientRect().x + 5,
        clientY: y
      }));
      const footprint = el => {
        const s = getComputedStyle(el);
        return {
          position: s.position,
          border: s.borderTopWidth,
          colour: s.borderTopColor,
          height: el.getBoundingClientRect().height
        };
      };
      const before = pane.scrollHeight,
        source = document.querySelector('[data-rack-accessory="horizontal-' + face + '"]'),
        dt = new DataTransfer();
      dispatch(source, 'dragstart', source.getBoundingClientRect().y + 5, dt);
      const row = document.querySelector('[data-rack-drop-u="26"]');
      dispatch(row, 'dragover', row.getBoundingClientRect().y + 5, dt);
      const horizontal = footprint(document.querySelector('.rack-drag-preview'));
      const horizontalScrollUnchanged = pane.scrollHeight === before;
      const label = document.querySelector('.rack-drag-hud').textContent;
      // Out-of-bounds placement must retain the approved invalid styling.
      const top = document.querySelector('[data-rack-drop-u="1"]');
      dispatch(top, 'dragover', top.getBoundingClientRect().y + 5, dt);
      const invalid = document.querySelector('.rack-drag-preview').classList.contains('invalid');
      dispatch(source, 'dragend', 0, dt);
      const v = document.querySelector('[data-vertical-accessory="vertical-' + face + '"]'),
        rail = document.querySelector('.vertical-rack-accessory-rail[data-side="right"]'),
        vd = new DataTransfer();
      dispatch(v, 'dragstart', v.getBoundingClientRect().y + 5, vd);
      dispatch(rail, 'dragover', rail.getBoundingClientRect().bottom - 600, vd);
      const vertical = footprint(document.querySelector('.rack-vertical-drop-preview'));
      const verticalScrollUnchanged = pane.scrollHeight === before;
      const left = document.querySelector('.vertical-rack-accessory-rail[data-side="left"]');
      dispatch(left, 'dragover', left.getBoundingClientRect().bottom - 1400, vd);
      const verticalInvalid = document.querySelector('.rack-vertical-drop-preview').classList.contains('invalid');
      const beforeInvalid = JSON.stringify(appState.rackAccessories);
      dispatch(left, 'drop', left.getBoundingClientRect().bottom - 1400, vd);
      const invalidDropUnchanged = JSON.stringify(appState.rackAccessories) === beforeInvalid;
      dispatch(v, 'dragend', 0, vd);
      return {
        horizontal,
        vertical,
        horizontalScrollUnchanged,
        verticalScrollUnchanged,
        label,
        invalid,
        verticalInvalid,
        invalidDropUnchanged,
        clean: !document.querySelector('.rack-drop-preview,.rack-drag-hud')
      };
    }, face);
    assert.equal(preview.horizontal.position, 'absolute');
    assert.equal(preview.vertical.position, 'absolute');
    assert.equal(preview.horizontal.border, '3px');
    assert.equal(preview.vertical.border, '3px');
    assert.equal(preview.horizontal.colour, 'rgb(59, 130, 246)');
    assert.equal(preview.vertical.colour, 'rgb(59, 130, 246)');
    assert.ok(preview.horizontalScrollUnchanged && preview.verticalScrollUnchanged && preview.invalid && preview.verticalInvalid && preview.invalidDropUnchanged && preview.clean, JSON.stringify(preview));
    assert.match(preview.label, /Move to U/);
    const horizontal = await page.evaluate(async face => {
      const ok = await moveRackAccessoryToPosition('horizontal-' + face, 'rack-0', 30);
      return {
        ok,
        scroll: document.querySelector('[data-rack-scroll]').scrollTop
      };
    }, face);
    assert.ok(horizontal.ok);
    assert.equal(horizontal.scroll, 700);
    const response = page.waitForResponse(r => r.url().endsWith('/api/inventory/state'));
    await page.evaluate(face => {
      const v = document.querySelector('[data-vertical-accessory="vertical-' + face + '"]'),
        rail = document.querySelector('.vertical-rack-accessory-rail[data-side="right"]'),
        dt = new DataTransfer();
      document.querySelector('[data-rack-scroll]').scrollTop = 700;
      v.dispatchEvent(new DragEvent('dragstart', {
        bubbles: true,
        dataTransfer: dt
      }));
      rail.dispatchEvent(new DragEvent('drop', {
        bubbles: true,
        cancelable: true,
        dataTransfer: dt,
        clientY: rail.getBoundingClientRect().bottom - 600
      }));
    }, face);
    await response;
    await page.waitForFunction(() => document.querySelector('[data-rack-scroll]').scrollTop === 700);
    const saved = await page.evaluate(async face => (await (await fetch('/api/inventory/state')).json()).rackAccessories.find(a => a.id === 'vertical-' + face), face);
    assert.equal(saved.side, 'right');
    assert.equal(saved.face, face);
    // Return to the left rail for the next scenario, through the normal saved record API.
    await page.evaluate(async face => {
      const a = appState.rackAccessories.find(a => a.id === 'vertical-' + face);
      a.side = 'left';
      await nextRackBridge.saveAccessory(a.id, a);
    }, face);
    await page.evaluate(face => openRackAccessoryEditor('rack-0', 30, 'horizontal-' + face), face);
    assert.ok((await page.locator('#rack-accessory-remove-button').getAttribute('class')).split(' ').includes('btn'));
    await page.locator('#rack-accessory-remove-button').click();
    await page.locator('#remove-cancel').click();
    assert.equal(await page.locator('#rack-accessory-remove-button').evaluate(el => el === document.activeElement), true);
    await page.evaluate(() => closeModal(true));
    const inventory = () => page.evaluate(async () => ({
      saved: await (await fetch('/api/inventory/state')).json(),
      local: JSON.parse(JSON.stringify(appState))
    }));
    const before = await inventory();
    await page.evaluate(face => openRackAccessoryEditor('rack-0', 10, 'vertical-' + face), face);
    await page.locator('#rack-accessory-remove-button').focus();
    await page.keyboard.press('Enter');
    const cancel = page.locator('#remove-cancel'),
      accept = page.locator('#remove-accept');
    assert.equal(await cancel.textContent(), 'Keep accessory');
    assert.equal(await accept.textContent(), 'Remove accessory');
    assert.ok(await cancel.evaluate(el => el === document.activeElement));
    assert.match(await page.locator('#remove-confirm').innerText(), /Other equipment will not be changed\./);
    for (const button of [cancel, accept]) {
      const style = await button.evaluate(el => {
        const s = getComputedStyle(el),
          r = el.getBoundingClientRect();
        return {
          padding: s.padding,
          border: s.borderTopWidth,
          radius: s.borderRadius,
          visible: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight
        };
      });
      assert.deepEqual(style, {
        padding: '10px 15px',
        border: '1px',
        radius: '9px',
        visible: true
      });
    }
    assert.equal(await cancel.evaluate(el => getComputedStyle(el).outlineColor), dark ? 'rgb(157, 201, 255)' : 'rgb(20, 43, 67)');
    assert.equal(await cancel.evaluate(el => getComputedStyle(el).outlineWidth), '2px');
    // The existing shared modal handler redirects Tab to the underlying editor.
    // Preserve that behaviour here; check both buttons' visible focus separately.
    await page.keyboard.press('Tab');
    assert.ok(await page.locator('#modal-content').evaluate(el => el.contains(document.activeElement)));
    await accept.focus();
    assert.ok(await accept.evaluate(el => el === document.activeElement));
    assert.equal(await accept.evaluate(el => getComputedStyle(el).outlineWidth), '2px');
    assert.equal(await accept.evaluate(el => getComputedStyle(el).color), dark ? 'rgb(254, 205, 211)' : 'rgb(179, 78, 69)');
    await cancel.hover();
    assert.equal(await cancel.evaluate(el => getComputedStyle(el).backgroundColor), dark ? 'rgb(48, 70, 92)' : 'rgb(245, 248, 251)');
    await accept.hover();
    assert.equal(await accept.evaluate(el => getComputedStyle(el).backgroundColor), dark ? 'rgb(76, 45, 58)' : 'rgb(255, 246, 244)');
    const boxes = await page.locator('#remove-confirm button').evaluateAll(els => els.map(el => ({
      x: el.getBoundingClientRect().x,
      y: el.getBoundingClientRect().y
    })));
    if (width >= 1280) {
      assert.equal(boxes[0].y, boxes[1].y);
      assert.ok(boxes[0].x < boxes[1].x);
    }
    if (width === 320) assert.ok(boxes[1].y > boxes[0].y, 'Narrow confirmation actions wrap');
    await cancel.click();
    assert.deepEqual(await inventory(), before);
    assert.ok(await page.locator('#rack-accessory-remove-button').evaluate(el => el === document.activeElement));
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#remove-confirm').count(), 0);
    assert.deepEqual(await inventory(), before);
    assert.ok(await page.locator('#rack-accessory-remove-button').evaluate(el => el === document.activeElement));
    if (width === 1440 && !dark && face === 'front') {
      await page.route('**/api/inventory/record/delete', route => route.fulfill({
        status: 503,
        json: {
          error: 'Fictional save failure'
        }
      }));
      await page.keyboard.press('Enter');
      await accept.click();
      await page.locator('#toast').filter({
        hasText: 'Accessory could not be removed. Your previous inventory is unchanged.'
      }).waitFor();
      assert.deepEqual(await inventory(), before);
      await page.unroute('**/api/inventory/record/delete');
      await page.locator('#rack-accessory-remove-button').focus();
    }
    await page.keyboard.press('Enter');
    const deleted = page.waitForResponse(r => r.url().endsWith('/api/inventory/record/delete'));
    await accept.click();
    assert.equal((await deleted).status(), 200);
    await page.locator('#modal-container').waitFor({
      state: 'hidden'
    });
    const after = await inventory(),
      selected = 'vertical-' + face;
    const {
        changeHistory: previousHistory,
        ...savedBefore
      } = before.saved,
      {
        changeHistory: removalHistory,
        ...savedAfter
      } = after.saved;
    assert.deepEqual(savedAfter, {
      ...savedBefore,
      rackAccessories: before.saved.rackAccessories.filter(a => a.id !== selected)
    });
    assert.equal(removalHistory.at(-1).changes[0].action, 'Deleted');
    assert.equal(removalHistory.at(-1).changes[0].recordSubject.id, selected);
    assert.deepEqual(after.local.rackAccessories, before.local.rackAccessories.filter(a => a.id !== selected));
    // Restore only this fictional record for the next viewport through the normal save API.
    await page.evaluate(async record => {
      if (!(await nextRackBridge.saveAccessory(record.id, record))) throw Error('Fixture restore failed');
      renderContent();
    }, before.local.rackAccessories.find(a => a.id === selected));
    const directBefore = await inventory();
    const viewRemove = page.locator('[data-rack-accessory="horizontal-' + face + '"] [data-action="delete-rack-accessory"]');
    await viewRemove.focus();
    await page.keyboard.press('Enter');
    assert.ok(await cancel.evaluate(el => el === document.activeElement));
    await page.keyboard.press('Tab');
    assert.ok(await accept.evaluate(el => el === document.activeElement));
    await page.keyboard.press('Shift+Tab');
    assert.ok(await cancel.evaluate(el => el === document.activeElement));
    await page.keyboard.press('Enter');
    assert.ok(await viewRemove.evaluate(el => el === document.activeElement));
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    assert.ok(await viewRemove.evaluate(el => el === document.activeElement));
    assert.deepEqual(await inventory(), directBefore);
  }
  assert.deepEqual(errors, []);
}

"use strict";

"use strict";

async function verifyPlacementLocationAndValidation(session) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    root,
    address,
    python
  } = require('../fixtures/browser-session.cjs');
  const {
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    tmp
  } = session;
  const database = path.join(tmp, 'inventory.sqlite3'),
    output = tmp;
  const identity = JSON.parse(fs.readFileSync(path.join(tmp, 'placement-sessions.json')));
  const snapshot = () => JSON.parse(python(`
import json,sqlite3,sys
with sqlite3.connect(sys.argv[1]) as db:
 print(json.dumps({table:db.execute('SELECT * FROM '+table+' ORDER BY rowid').fetchall() for table in ['inventory_devices','inventory_racks','inventory_rack_accessories','inventory_ip_allocations','role_grants','account_permission_overrides']}))
`, [database]));
  const records = () => Object.fromEntries(snapshot().inventory_devices.map(row => [row[0], JSON.parse(row[2])]));
  const load = async () => {
    await page.goto(address + '/inventory');
    await page.locator('#app[aria-busy="false"]').waitFor();
  };
  const toggle = async (feature, enabled) => {
    const r = await context.request.post(address + '/api/settings/features', {
      headers: {
        Origin: address,
        'X-CSRF-Token': identity.csrf
      },
      data: {
        feature,
        enabled,
        confirmDisable: true
      }
    });
    assert.equal(r.status(), 200, await r.text());
  };
  const dashboard = async (tab = 'overview') => {
    await page.evaluate(tab => {
      closeModal(true);
      switchTab('dashboard');
      activeDashboardTab = tab;
      renderContent();
    }, tab);
  };
  const waitForErrorNotification = () => page.waitForFunction(() => {
    const toast = document.getElementById('toast'),
      style = getComputedStyle(toast),
      rect = toast.getBoundingClientRect();
    return toast.dataset.notificationType === 'error' && style.opacity === '1' && Number(style.zIndex) >= 10000 && rect.y >= 0 && rect.bottom <= innerHeight;
  });
  const initial = snapshot(),
    errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // Opening, tab changes and unrelated edits must not apply a new Location.
  await page.evaluate(() => {
    switchTab('devices');
    openDeviceModal('mounted');
  });
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-location').inputValue(), 'Original Rack Name');
  await page.locator('#dev-rack-id').selectOption('rack-b', {
    force: true
  });
  assert.equal(await page.locator('#dev-location').inputValue(), 'Second Rack Room');
  await page.locator('#dev-location').selectOption('Office', {
    force: true
  });
  await page.locator('#dev-rack-id').selectOption('rack', {
    force: true
  });
  assert.equal(await page.locator('#dev-location').inputValue(), 'Office');
  await page.evaluate(() => closeModal(true));
  await page.evaluate(() => openDeviceModal('shelf'));
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-location').inputValue(), 'Original Shelf Location');
  await page.locator('#dev-rack-shelf').selectOption('shelf-a', {
    force: true
  });
  assert.equal(await page.locator('#dev-location').inputValue(), 'Rack Room');
  await page.locator('#dev-shelf-rack').selectOption('rack-b', {
    force: true
  });
  await page.locator('#dev-rack-shelf').selectOption('shelf-b', {
    force: true
  });
  assert.equal(await page.locator('#dev-location').inputValue(), 'Second Rack Room');
  await page.evaluate(() => closeModal(true));
  assert.deepEqual(snapshot(), initial, 'Selection/Cancel mutated saved inventory or grants');
  // Preserve the accepted Add Device default and manual override.
  await page.evaluate(() => openDeviceModal());
  await page.locator('#device-editor-form').waitFor();
  await page.locator('#dev-type').selectOption('Switch', {
    force: true
  });
  await page.locator('#dev-mount-type').selectOption('Rack Mounted', {
    force: true
  });
  await page.locator('#dev-rack-id').selectOption('rack', {
    force: true
  });
  assert.equal(await page.locator('#dev-location').inputValue(), 'Rack Room');
  await page.locator('#dev-location').selectOption('Office', {
    force: true
  });
  await page.locator('#dev-rack-id').selectOption('rack-b', {
    force: true
  });
  assert.equal(await page.locator('#dev-location').inputValue(), 'Office');
  await page.evaluate(() => closeModal(true));
  assert.deepEqual(snapshot(), initial);
  // Real native-invalid submission: Start U, correct tab, inline feedback and visible toast.
  await page.evaluate(() => openDeviceModal('mounted'));
  await page.locator('#device-editor-form').waitFor();
  await page.locator('#dev-rack-u').selectOption('', {
    force: true
  });
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  await page.waitForFunction(() => document.getElementById('toast').dataset.notificationType === 'error' && !document.getElementById('toast').classList.contains('opacity-0'));
  assert.equal(await page.locator('#dev-rack-u').getAttribute('aria-invalid'), 'true');
  assert.ok(await page.locator('[data-device-editor-feedback]').isVisible());
  assert.equal(await page.locator('#device-editor-form').evaluate(form => form.contains(document.activeElement)), true);
  const validationMessage = await page.locator('[data-device-editor-feedback]').innerText();
  assert.match(validationMessage, /Start U/i);
  await waitForErrorNotification();
  const paint = await page.evaluate(() => {
    const toast = document.getElementById('toast'),
      r = toast.getBoundingClientRect();
    const x = Math.min(innerWidth - 1, r.right - 8),
      y = Math.min(innerHeight - 1, r.bottom - 8);
    return {
      visible: r.top >= 0 && r.bottom <= innerHeight,
      above: document.elementFromPoint(x, y)?.closest('#toast') === toast
    };
  });
  // The toast is intentionally pointer-transparent; use paint order with pointer events temporarily enabled.
  const above = await page.evaluate(() => {
    const t = document.getElementById('toast');
    const old = t.style.pointerEvents;
    t.style.pointerEvents = 'auto';
    const r = t.getBoundingClientRect(),
      top = document.elementFromPoint(r.right - 8, r.bottom - 8)?.closest('#toast') === t;
    t.style.pointerEvents = old;
    return top;
  });
  assert.ok(paint.visible && above, 'Error notification paints behind the editor');
  assert.deepEqual(snapshot(), initial, 'Invalid submission changed saved inventory');
  const pictures = [];
  for (const width of [1440, 390]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({
      width,
      height: width === 390 ? 844 : 950
    });
    await page.evaluate(theme => document.documentElement.classList.toggle('dark', theme === 'dark'), theme);
    await page.evaluate(message => showDeviceEditorFeedback(message, 'dev-rack-u'), validationMessage);
    await waitForErrorNotification();
    const name = 'validation-' + theme + '-' + width + '.png';
  }
  await page.evaluate(() => closeModal(true));
  await toggle('racks', false);
  await toggle('ipam', false);
  await load();
  await page.evaluate(() => {
    switchTab('devices');
    openDeviceDetailView('shelf');
  });
  assert.match(await page.locator('#modal-content').innerText(), /Rack information is not available with your current access/);
  assert.doesNotMatch(await page.locator('#modal-content').innerText(), /Recorded shelf unavailable|Printer Shelf|Shelf U4|Network Rack/);
  await page.getByText('Rack information is not available with your current access.', {
    exact: true
  }).first().scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    closeModal(true);
    openDeviceModal('shelf');
  });
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-location').inputValue(), 'Original Shelf Location');
  assert.ok(await page.locator('#dev-location').isDisabled());
  await page.evaluate(() => closeModal(true));
  for (const width of [1440, 390]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({
      width,
      height: width === 390 ? 844 : 950
    });
    await page.evaluate(theme => document.documentElement.classList.toggle('dark', theme === 'dark'), theme);
    for (const tab of ['overview', 'insights', 'activity']) {
      await dashboard(tab);
      const name = 'dashboard-' + tab + '-' + theme + '-' + width + '.png';
    }
  }
  for (const key of ['devices', 'ipam', 'racks']) await toggle(key, true);
  await load();
  const missing = await page.evaluate(() => {
    const old = appState.rackAccessories;
    appState.rackAccessories = [];
    const text = getRackShelfLocation(appState.devices.find(d => d.id === 'shelf'));
    appState.rackAccessories = old;
    return text;
  });
  assert.match(missing, /Recorded shelf unavailable/);
  assert.deepEqual(errors, []);
}

const {run,prepareStaffEquipment}=require('../fixtures/browser-session.cjs');

async function runAll(){
const failures=[];
for(const check of [
async()=>{await run(verifyRackDimensionsAndEditorActions);},
async()=>{await run(verifyRackLocationDefaults);},
async()=>{await run(verifyRackPrintAndForms);},
async()=>{await run(verifyRackShelfAssociations);},
async()=>{await run(verifyRackFormsAndMovement,{profile:'compatibility-racks'});},
async()=>{await run(verifyRackPreviewAndRemoval,{});},
async()=>{await run(verifyPlacementLocationAndValidation,{profile:'placement'});}
]){try{await check();}catch(error){console.error(error);failures.push(error);}}
if(failures.length)throw new AggregateError(failures,'Feature browser checks failed');
}
if(require.main===module)runAll().catch(error=>{console.error(error);process.exitCode=1;});

module.exports.runNative=async function(){
await run(verifyPlacementLocationAndValidation,{profile:'placement'});
};

const {checkRackOverview}=require('./rack-overview.cjs');
