const assert = require('node:assert/strict');
const {inspect,coverage,layoutSuite} = require('./ui-layout.cjs');
(async () => {
  const browser = await require('playwright').chromium.launch({executablePath:process.env.CAFFOOT_CHROMIUM_PATH});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844}});
    await page.setContent(`<style>body{margin:0}form{display:flex;gap:7px;width:300px;background:white}
      button{color:black;background:white;height:44px}</style><form><button id="required-control">Save</button><button>Cancel</button><button id="conditional" hidden>Optional Action</button></form>`);
    const fixture = {id:'sample',role:'editor',root:'form',required:'#required-control',width:390,theme:'light',cap:580,
      rules:{':scope':{css:{gap:'7px'}},'button:first-child':{contrast:true,text:'Save',min:{height:44}},'#conditional':{count:0}}};
    const read = async () => (await page.evaluate(inspect,fixture)).failures;
    assert.deepEqual(await read(),[]);
    await page.locator('#conditional').evaluate(node => node.hidden=false);
    assert.ok((await read()).some(f => f.selector === '#conditional' && f.actual === 1 && f.expected === 0));
    await page.locator('#conditional').evaluate(node => node.hidden=true);
    await page.locator('#required-control').evaluate(node => node.hidden=true);
    assert.ok((await read()).some(f => f.selector === '#required-control' && f.actual === 0));
    await page.locator('#required-control').evaluate(node => node.hidden=false);
    assert.deepEqual(await read(),[]);
    await page.addStyleTag({content:'form{gap:0;width:590px}button{color:#aaa;height:38px}button+button{margin-left:-8px}'});
    await page.locator('button').first().evaluate(node => node.textContent='save');
    const failures = JSON.stringify(await read());
    for (const issue of ['maximum 580','no overlap','7px','contrast','Save','>= 44']) assert.ok(failures.includes(issue),failures);
    assert.equal(coverage(['sample'],new Set()).length,6);
    await page.locator('form').evaluate(node => node.remove());
    assert.match(JSON.stringify(await read()),/visible fixture/);
    // A declared CSS gap is insufficient when margins or transforms close the real space.
    await page.setContent('<style>body{margin:0}.actions{display:flex;gap:10px}button{height:40px}</style><form><div class="actions"><button>Add</button><button>Remove</button></div></form>');
    const spacing={id:'network-spacing',role:'Devices editor',root:'form',required:'.actions',width:390,theme:'light',rules:{'.actions':{siblings:{selector:':scope > button',count:2,column:10,row:12}}}};
    const readSpacing=async()=> (await page.evaluate(inspect,spacing)).failures;
    assert.deepEqual(await readSpacing(),[]);
    await page.locator('.actions button').nth(1).evaluate(node=>node.style.transform='translateX(-10px)');
    assert.ok((await readSpacing()).some(f=>f.expected==='sibling gap >= 10'));
    await page.locator('.actions button').nth(1).evaluate(node=>{node.style.transform='';node.parentElement.after(node);});
    assert.ok((await readSpacing()).some(f=>f.expected==='sibling count 2'));
    await page.setContent('<style>body{margin:0}.field{display:flex;flex-direction:column;gap:6px;width:200px}</style><form><label class="field"><span>Interface Name</span><input></label></form>');
    const fieldSpacing={id:'network-field-spacing',role:'Devices editor',root:'form',required:'.field',width:390,theme:'light',rules:{'.field':{fieldGap:6}}};
    assert.deepEqual((await page.evaluate(inspect,fieldSpacing)).failures,[]);
    await page.locator('input').evaluate(node=>node.style.transform='translateX(3px)');
    assert.ok((await page.evaluate(inspect,fieldSpacing)).failures.some(f=>f.expected==='aligned label with gap 6'));
    // The existing validation standard requires one associated field message,
    // beside the control, without repeating the same text in a summary or toast.
    await page.setContent('<style>body{margin:0}label{display:flex;flex-direction:column;width:200px}</style><form><label>Name<input aria-invalid="true" aria-describedby="name-error"><small id="name-error" role="alert">Enter a name.</small></label><p id="summary" role="alert" hidden>Enter a name.</p></form>');
    const validation={id:'field-error',role:'editor',root:'form',required:'input',width:390,theme:'light',
      rules:{input:{fieldError:{selector:'#name-error',group:'label'}}}};
    const readValidation=async()=> (await page.evaluate(inspect,validation)).failures;
    assert.deepEqual(await readValidation(),[]);
    await page.locator('#summary').evaluate(node=>node.hidden=false);
    assert.ok((await readValidation()).some(f=>f.expected==='no duplicated visible field error'));
    await page.locator('#summary').evaluate(node=>node.hidden=true);
    await page.locator('input').evaluate(node=>node.removeAttribute('aria-describedby'));
    assert.ok((await readValidation()).some(f=>f.expected==='one associated actionable field error'));
    await page.locator('input').evaluate(node=>node.setAttribute('aria-describedby','name-error'));
    await page.locator('#name-error').evaluate(node=>node.closest('label').after(node));
    assert.ok((await readValidation()).some(f=>f.expected==='field error beside its control group'));
    // Model the actual searchable select structure and visually hidden native
    // source used by enhanceLongSelects. The visible control must still measure
    // 42px, and neither a missing nor a duplicate representation is acceptable.
    await page.setContent(`<style>
      body{margin:0}#rack-fixture{width:300px;background:white}
      select,button{box-sizing:border-box;width:100%;height:42px;display:block}
      .caffoot-search-native{position:absolute!important;width:1px!important;height:1px!important;min-height:1px!important;opacity:0!important;pointer-events:none!important}
      </style><div id="rack-fixture"><form>Rack Editor<label>Location
      <select id="rack-location"><option>Test Room</option></select>
      </label></form></div>`);
    const locationControl = '#rack-location, #rack-location[data-caffoot-search="true"].caffoot-search-native + .caffoot-select-host > button.caffoot-search-trigger';
    const rackFixture = {id:'rack-location',role:'editor',root:'#rack-fixture',required:'form',
      width:390,theme:'light',cap:580,rules:{[locationControl]:{count:1,size:{height:42}}}};
    const readRack = async () => (await page.evaluate(inspect,rackFixture)).failures;
    const native = page.locator('#rack-location');
    assert.deepEqual(await readRack(),[]);
    await native.evaluate(node => {
      node.tabIndex=-1;
      node.dataset.caffootSearch='true';
      node.classList.add('caffoot-search-native');
      node.insertAdjacentHTML('afterend','<div class="caffoot-select-host"><button type="button" class="caffoot-search-trigger" aria-label="Location">Test Room</button></div>');
    });
    const trigger = page.locator('.caffoot-search-trigger');
    assert.deepEqual(await readRack(),[]);
    const genericRack=async()=> (await page.evaluate(inspect,{...rackFixture,rules:{}})).failures;
    await trigger.evaluate(node=>node.parentElement.hidden=true);
    assert.ok((await genericRack()).some(f=>f.expected==='one visible searchable select trigger'));
    await native.evaluate(node=>node.parentElement.hidden=true);
    assert.deepEqual(await genericRack(),[]);
    await native.evaluate(node=>node.parentElement.hidden=false);
    await trigger.evaluate(node=>{node.parentElement.hidden=false;node.style.pointerEvents='none';});
    assert.ok((await genericRack()).some(f=>f.expected==='reachable action'));
    await trigger.evaluate(node=>node.style.removeProperty('pointer-events'));
    await native.evaluate(node=>node.tabIndex=0);
    assert.ok((await readRack()).some(f=>f.expected.includes('non-tabbable select')));
    await native.evaluate(node=>node.tabIndex=-1);
    await trigger.evaluate(node => node.style.height='38px');
    assert.ok((await readRack()).some(f => f.selector === locationControl+'[0] height' && f.actual === 38 && f.expected === 42));
    await trigger.evaluate(node => node.style.height='42px');
    await trigger.evaluate(node => node.style.display='none');
    assert.ok((await readRack()).some(f => f.selector === locationControl && f.actual === 0 && f.expected === 1));
    await trigger.evaluate(node => node.style.display='block');
    await native.evaluate(node => node.style.setProperty('opacity','1','important'));
    assert.ok((await readRack()).some(f => f.selector === locationControl && f.actual === 2 && f.expected === 1));
    await native.evaluate(node => node.style.removeProperty('opacity'));
    await trigger.evaluate(node => node.after(node.cloneNode(true)));
    assert.ok((await readRack()).some(f => f.selector === locationControl && f.actual === 2 && f.expected === 1));
    await page.locator('.caffoot-search-trigger').last().evaluate(node => node.remove());
    assert.deepEqual(await readRack(),[]);
    await page.setContent(`<style>.password-field{position:relative;display:flex;align-items:center}
      input{width:100%;height:46px;padding-right:65px}button{position:absolute;right:10px}</style>
      <main class="auth-shell"><form id="form"><label for="password">Password
      <span class="password-field"><input id="password" type="password"><button class="show-password"
      data-reveal="password" type="button">Show</button></span></label></form></main>`);
    const readReveal=async()=> (await page.evaluate(inspect,{id:'reveal',root:'#form',required:'#password',
      role:'visitor',width:390,theme:'light'})).failures;
    assert.deepEqual(await readReveal(),[]);
    const reveal=page.locator('.show-password');
    for (const [attribute,value] of [['data-reveal','other'],['tabindex','-1'],['hidden','']]) {
      await reveal.evaluate((node,[key,val])=>node.setAttribute(key,val),[attribute,value]);
      assert.ok((await readReveal()).some(f=>f.expected.includes('Show/Hide')));
      await reveal.evaluate((node,key)=>node.removeAttribute(key),attribute);
      await reveal.evaluate(node=>node.dataset.reveal='password');
    }
    await reveal.evaluate(node=>node.style.right='80px');
    assert.match(JSON.stringify(await readReveal()),/reserved password padding.*no overlap/);
    await reveal.evaluate(node=>{node.style.right='10px';node.style.pointerEvents='none';});
    assert.ok((await readReveal()).some(f=>f.expected==='reachable action'));
    // The UK date component deliberately places its calendar trigger inside
    // reserved input padding, not over the usable text area or another field.
    await page.setContent(`<style>
      body{margin:0}form{width:300px;background:white}
      .caffoot-uk-date-wrap{display:block;position:relative;width:100%}
      .caffoot-uk-date-text{box-sizing:border-box;width:100%;height:42px;padding-right:44px;border:1px solid black}
      .caffoot-uk-date-source{position:absolute;inset:0;width:100%;height:100%;opacity:0;pointer-events:none}
      .caffoot-uk-date-trigger{position:absolute;top:4px;bottom:4px;right:4px;width:35px}
      #adjacent{box-sizing:border-box;width:100%;height:42px}
      </style><form><span class="caffoot-uk-date-wrap">
      <input type="date" class="caffoot-uk-date-source" data-caffoot-uk-date="true" id="original-date" tabindex="-1" aria-hidden="true">
      <input type="text" class="caffoot-uk-date-text" id="visible-date">
      <button type="button" class="caffoot-uk-date-trigger" aria-label="Choose Date"></button>
      </span><input id="adjacent"></form>`);
    const dateFixture={id:'date',role:'editor',root:'form',required:'#visible-date',
      width:390,theme:'light',rules:{'#visible-date':{count:1}}};
    const readDate=async () => (await page.evaluate(inspect,dateFixture)).failures;
    const dateTrigger=page.locator('.caffoot-uk-date-trigger');
    const dateText=page.locator('#visible-date');
    assert.deepEqual(await readDate(),[]);
    await dateText.evaluate(node=>node.readOnly=true);
    assert.ok((await readDate()).some(f=>f.expected.includes('matching field availability')));
    await dateText.evaluate(node=>{node.readOnly=false;node.tabIndex=-1;});
    assert.ok((await readDate()).some(f=>f.expected.includes('matching field availability')));
    await dateText.evaluate(node=>node.removeAttribute('tabindex'));
    await dateTrigger.evaluate(node=>node.style.pointerEvents='none');
    assert.ok((await readDate()).some(f=>f.expected==='reachable action'));
    await dateTrigger.evaluate(node=>node.style.removeProperty('pointer-events'));
    await dateTrigger.evaluate(node=>node.disabled=true);
    assert.ok((await readDate()).some(f=>f.expected.includes('matching field availability')));
    await dateTrigger.evaluate(node=>node.disabled=false);
    await dateTrigger.evaluate(node => node.style.right='30px');
    assert.ok((await readDate()).some(f=>f.expected==='calendar trigger inside reserved date input padding'));
    await dateTrigger.evaluate(node => node.style.right='-10px');
    assert.ok((await readDate()).some(f=>f.expected==='calendar trigger inside reserved date input padding'));
    await dateTrigger.evaluate(node => node.style.removeProperty('right'));
    await dateText.evaluate(node => node.style.paddingRight='20px');
    assert.ok((await readDate()).some(f=>f.expected==='calendar trigger inside reserved date input padding'));
    await dateText.evaluate(node => node.style.removeProperty('padding-right'));
    await dateTrigger.evaluate(node => node.hidden=true);
    assert.ok((await readDate()).some(f=>f.expected.includes('one visible calendar trigger')));
    await dateTrigger.evaluate(node => node.hidden=false);
    await dateTrigger.evaluate(node => node.after(node.cloneNode(true)));
    assert.ok((await readDate()).some(f=>f.expected.includes('one visible calendar trigger')));
    await dateTrigger.last().evaluate(node => node.remove());
    const adjacent=page.locator('#adjacent');
    await adjacent.evaluate(node=>{node.style.position='relative';node.style.top='-24px';});
    assert.ok((await readDate()).some(f=>f.expected==='no overlap'));
    await adjacent.evaluate(node=>{node.style.removeProperty('position');node.style.removeProperty('top');});
    await page.locator('#original-date').evaluate(node=>node.style.opacity='1');
    assert.ok((await readDate()).some(f=>f.expected.includes('one hidden ISO source')));
    await page.locator('#original-date').evaluate(node=>node.style.removeProperty('opacity'));
    assert.deepEqual(await readDate(),[]);
    await dateText.evaluate(node=>node.parentElement.className='');
    assert.ok((await readDate()).some(f=>f.expected==='direct UK date wrapper'));
    // Diagnostic-only regression: a raw overlap outside the scrollport is
    // still a failure, but reports the actual controls and clipping evidence.
    await page.setContent(`<style>
      body{margin:0}form{width:300px;background:white}
      #scrollport{height:40px;overflow:auto}
      #spacer{height:40px}
      #clipped-field,#footer-action{display:block;box-sizing:border-box;width:100%;height:40px;margin:0}
      </style><form><div id="scrollport"><div id="spacer"></div>
      <input id="clipped-field" type="text"></div>
      <button id="footer-action" type="button" data-action="close-modal">Cancel</button></form>`);
    const clipFixture={id:'clipping-diagnostics',role:'editor',root:'form',
      required:'#footer-action',width:390,theme:'light',rules:{}};
    const readClip=async () => (await page.evaluate(inspect,clipFixture)).failures;
    const clippedFailures=await readClip();
    const clipped=clippedFailures.find(f=>f.expected==='no overlap');
    assert.ok(clipped,'Raw overlap must still fail');
    assert.equal(clipped.actual,'clipped-field');
    assert.equal(clipped.diagnostics.current.element.id,'footer-action');
    assert.equal(clipped.diagnostics.current.element.action,'close-modal');
    assert.equal(clipped.diagnostics.previous.element.id,'clipped-field');
    assert.equal(clipped.diagnostics.previous.approximateClippedBounds,null);
    assert.ok(clipped.diagnostics.previous.clippingAncestors.some(a=>a.element.id==='scrollport'&&a.overflowY==='auto'&&a.client.bottom===40));
    assert.equal(clipped.diagnostics.rawIntersection.top,40);
    await page.locator('#scrollport').evaluate(node=>node.scrollTop=40);
    assert.deepEqual(await readClip(),[]);
    // A real overlap inside the scrollport remains a failure as well.
    await page.locator('#footer-action').evaluate(node=>node.style.marginTop='-10px');
    const visibleOverlap=(await readClip()).find(f=>f.expected==='no overlap');
    assert.ok(visibleOverlap);
    assert.ok(visibleOverlap.diagnostics.previous.approximateClippedBounds);
    assert.ok(visibleOverlap.diagnostics.current.approximateClippedBounds);

    // The approved Device editor has a separate normal-flow footer and a
    // vertically scrollable body. Other scrollports still use the old rule.
    await page.setContent(`<style>
      body{margin:0}
      #boxless{display:contents;overflow:hidden}
      .device-editor-dialog{width:300px;overflow:hidden}
      .device-review-body{height:80px;overflow:auto}
      .device-review-footer{display:flex;height:40px}
      #device-spacer{height:80px}
      #body-field,#other-field{display:block;box-sizing:border-box;width:100%;height:40px;margin:0}
      .device-review-footer button{box-sizing:border-box;width:50%;height:40px;margin:0}
      </style><div id="boxless"><div class="device-editor-dialog">
      <div class="device-review-body"><form><div id="device-spacer"></div>
      <div id="field-holder"><input id="body-field" type="text"></div>
      <input id="other-field" type="text"></form></div>
      <footer class="device-review-footer"><button id="cancel-action" type="button">Cancel</button>
      <button id="save-action" type="submit">Save Device</button></footer></div></div>`);
    const deviceFixture={id:'device-scrollport',role:'editor',root:'.device-editor-dialog',
      required:'form',width:390,theme:'light',rules:{}};
    const readDevice=async () => (await page.evaluate(inspect,deviceFixture)).failures;
    const deviceBody=page.locator('.device-review-body');
    const deviceFooter=page.locator('.device-review-footer');
    const bodyField=page.locator('#body-field');
    const otherField=page.locator('#other-field');
    const saveAction=page.locator('#save-action');
    assert.deepEqual(await readDevice(),[]);
    assert.equal(await deviceBody.evaluate(node=>node.scrollTop),0,'Restore the original scroll position');
    // Genuine overlap within either region must still fail, even below the scrollport.
    await otherField.evaluate(node=>node.style.marginTop='-10px');
    assert.ok((await readDevice()).some(f=>f.expected==='no overlap'&&f.actual==='body-field'));
    await otherField.evaluate(node=>node.style.removeProperty('margin-top'));
    await saveAction.evaluate(node=>node.style.marginLeft='-15px');
    const footerOverlap=(await readDevice()).find(f=>f.expected==='no overlap'&&f.actual==='cancel-action');
    assert.ok(footerOverlap);
    assert.ok(footerOverlap.diagnostics.current.approximateClippedBounds,'Boxless mount must not clip footer');
    assert.ok(!footerOverlap.diagnostics.current.clippingAncestors.some(a=>a.element.id==='boxless'));
    await saveAction.evaluate(node=>node.style.removeProperty('margin-left'));
    await deviceFooter.evaluate(node=>node.style.marginTop='-10px');
    assert.ok((await readDevice()).some(f=>f.expected==='separate scrollable Device body and fully contained footer'));
    await deviceFooter.evaluate(node=>node.style.removeProperty('margin-top'));
    await deviceBody.evaluate(node=>node.style.overflowY='hidden');
    assert.ok((await readDevice()).some(f=>f.expected==='separate scrollable Device body and fully contained footer'));
    await deviceBody.evaluate(node=>node.style.removeProperty('overflow-y'));
    // A field trapped in a nested clip cannot be reached merely by scrolling the body.
    await page.locator('#field-holder').evaluate(node=>{node.style.height='10px';node.style.overflow='hidden';});
    assert.ok((await readDevice()).some(f=>f.selector==='body-field'&&f.expected==='scrollable Device field fully reachable with unchanged reachable footer'));
    await page.locator('#field-holder').evaluate(node=>{node.style.removeProperty('height');node.style.removeProperty('overflow');});
    await bodyField.evaluate(node=>{node.style.position='absolute';node.style.top='80px';});
    assert.ok((await readDevice()).some(f=>f.expected==='no overlap'&&f.actual==='body-field'));
    await bodyField.evaluate(node=>{node.style.removeProperty('position');node.style.removeProperty('top');});
    assert.deepEqual(await readDevice(),[]);
    assert.equal(await deviceBody.evaluate(node=>node.scrollTop),0);

    await deviceBody.evaluate(node=>node.scrollTop=80);
    await saveAction.evaluate(node=>node.style.pointerEvents='none');
    assert.ok((await readDevice()).some(f=>f.expected==='reachable action'));

    await saveAction.evaluate(el=>el.style.removeProperty('pointer-events'));
    await page.locator('.device-editor-dialog').evaluate(shell=>shell.insertAdjacentHTML('afterbegin',
      '<header class="device-heading device-review-head" style="display:flex;height:40px">'+
      '<button class="device-review-close" data-action="close-modal">×</button>'+
      '<div class="device-form-tabs" role="tablist" data-device-tabs="true">'+
      '<button role="tab" aria-selected="true">General</button></div></header>'));
    await deviceBody.evaluate(el=>{el.querySelector("form").style.paddingBottom="40px";el.scrollTop=120;});
    assert.deepEqual(await readDevice(),[]);
    assert.equal(await deviceBody.evaluate(el=>el.scrollTop),120);
    const tab=page.locator('[role="tab"]');
    await tab.evaluate(el=>el.style.pointerEvents='none');
    assert.ok((await readDevice()).some(f=>f.expected.includes('unchanged reachable header and footer')));
    await tab.evaluate(el=>{el.style.removeProperty('pointer-events');el.parentElement.removeAttribute('data-device-tabs');});
    assert.ok((await readDevice()).some(f=>f.expected==='no overlap'));
    await page.locator('header').evaluate(el=>el.remove());
    await deviceBody.evaluate(el=>el.querySelector("form").style.removeProperty("padding-bottom"));

    // Same shared components, but the ticket-specific attributes and a
    // single Close Window are required even when no editing actions remain.
    await page.locator('.device-editor-dialog').evaluate(shell=>{
      shell.className='service-desk-dialog';
      shell.style.width='300px';
      shell.querySelector('.device-review-body').dataset.ticketBody='';
      const footer=shell.querySelector('footer');
      footer.dataset.ticketFooter='';
      footer.innerHTML='<button data-ticket-dismiss>Close Window</button>';
    });
    const readTicket=async()=> (await page.evaluate(inspect,{...deviceFixture,
      id:'ticket-scrollport',root:'.service-desk-dialog'})).failures;
    await deviceBody.evaluate(el=>el.scrollTop=0);
    assert.deepEqual(await readTicket(),[]);
    assert.equal(await deviceBody.evaluate(el=>el.scrollTop),0);
    await deviceFooter.evaluate(el=>delete el.dataset.ticketFooter);
    assert.ok((await readTicket()).some(f=>f.expected==='no overlap'));
    await deviceFooter.evaluate(el=>{el.dataset.ticketFooter='';el.style.marginTop='-10px';});
    assert.ok((await readTicket()).some(f=>f.expected==='separate scrollable Service Desk body and fully contained footer'));
    await deviceFooter.evaluate(el=>el.style.removeProperty('margin-top'));
    await bodyField.evaluate(el=>el.style.pointerEvents='none');
    assert.ok((await readTicket()).some(f=>f.expected==='scrollable Service Desk field fully reachable with unchanged reachable footer'));
    await bodyField.evaluate(el=>el.style.removeProperty('pointer-events'));
    await otherField.evaluate(el=>el.style.marginTop='-10px');
    assert.ok((await readTicket()).some(f=>f.expected==='no overlap' && f.actual==='body-field'));

    // Only the approved generator and preview structures may clip across their own boundaries.
    for(const [kind,title] of [['generator','Add Multiple Subnets'],['preview','Review Subnets']]){
      await page.setContent(`<style>body{margin:0}#modal-content{width:300px;background:white}
        .ipam-modal-head{height:40px;display:flex;justify-content:space-between}h2{margin:0;font-size:16px}
        form{display:flex;flex-direction:column;margin:0}.ipam-modal-body{height:80px;overflow:auto}
        input,button{box-sizing:border-box;height:40px}input{display:block;width:100%}
        footer{display:flex;height:40px}footer button{width:50%}</style>
        <div id="modal-content" class="ipam-modal ipam-subnet-${kind}">
        <div class="ipam-modal-head"><h2>${title}</h2><button type="button" class="ipam-modal-close app-modal-close" data-action="close-modal">Close ×</button></div>
        <form id="subnet-batch-${kind}" data-ipam-subnet-creation><div class="ipam-modal-body">
        <div style="height:80px"></div><input id="ipam-field"></div>
        <footer class="ipam-modal-actions"><button type="button" data-action="close-modal">Cancel</button><button type="submit">Save</button></footer></form></div>`);
      const readIpam=async()=> (await page.evaluate(inspect,{id:kind,role:'IPAM editor',root:'#modal-content',required:'#ipam-field',width:390,theme:'light'})).failures;
      const body=page.locator('.ipam-modal-body'),field=page.locator('#ipam-field'),footer=page.locator('footer');
      assert.deepEqual(await readIpam(),[]);
      assert.equal(await body.evaluate(el=>el.scrollTop),0);
      await footer.evaluate(el=>el.style.marginTop='-10px');
      assert.ok((await readIpam()).some(f=>f.expected.includes('separate scrollable IPAM')));
      await footer.evaluate(el=>el.style.removeProperty('margin-top'));
      await page.locator('form').evaluate(el=>el.removeAttribute('data-ipam-subnet-creation'));
      assert.ok((await readIpam()).some(f=>f.expected.includes('separate scrollable IPAM')));
      await page.locator('form').evaluate(el=>el.setAttribute('data-ipam-subnet-creation',''));
      await page.locator('.ipam-modal-close').evaluate(el=>el.style.pointerEvents='none');
      assert.ok((await readIpam()).some(f=>f.expected.includes('unchanged reachable header and footer')));
      await page.locator('.ipam-modal-close').evaluate(el=>el.style.removeProperty('pointer-events'));
      await field.evaluate(el=>el.style.pointerEvents='none');
      assert.ok((await readIpam()).some(f=>f.expected.includes('fully reachable')));
      await field.evaluate(el=>el.style.removeProperty('pointer-events'));
      await field.evaluate(el=>{el.insertAdjacentHTML('afterend','<input id="overlap">');el.nextElementSibling.style.marginTop='-20px';});
      assert.ok((await readIpam()).some(f=>f.expected==='no overlap'));
      await page.locator('#overlap').evaluate(el=>el.remove());
      await body.evaluate(el=>el.style.overflow='hidden');
      assert.ok((await readIpam()).some(f=>f.expected.includes('separate scrollable IPAM')));
      await body.evaluate(el=>el.style.removeProperty('overflow'));
      assert.deepEqual(await readIpam(),[]);
    }

    await page.setContent(`<style>.modal{width:300px}.users-modal-scroll{height:80px;overflow:auto}
      input,button{display:block;width:100%;box-sizing:border-box;height:40px}</style>
      <div data-staff-account-modal><div class="account-management-modal"><div class="modal" role="dialog">
      <div class="users-modal-scroll account-management-content"><div style="height:80px"></div>
      <input id="user-email"></div><div class="modal-actions account-management-footer">
      <button data-action="users-done-editor">Close Window</button></div></div></div></div>`);
    const readAccount=async()=> (await page.evaluate(inspect,{...deviceFixture,
      id:'account-scrollport',root:'.modal',required:'#user-email'})).failures;
    assert.deepEqual(await readAccount(),[]);
    assert.equal(await page.locator('.users-modal-scroll').evaluate(el=>el.scrollTop),0);
    await page.locator('button').evaluate(el=>el.style.pointerEvents='none');
    assert.ok((await readAccount()).some(f=>f.expected==='reachable action'));
    await page.locator('button').evaluate(el=>{el.style.pointerEvents='auto';el.dataset.action='other';});
    assert.ok((await readAccount()).some(f=>f.expected==='no overlap'));
    await page.locator('button').evaluate(el=>el.dataset.action='users-done-editor');
    await page.locator('#user-email').evaluate(el=>el.style.pointerEvents='none');
    assert.ok((await readAccount()).some(f=>f.expected==='scrollable Manage Account field fully reachable with unchanged reachable footer'));
    await page.locator('.users-modal-scroll').evaluate(el=>el.style.overflow='hidden');
    assert.ok((await readAccount()).some(f=>f.expected==='no overlap'));

    // Batch duplication has its own approved header/body/footer structure.
    // Missing header controls or a trapped body must not gain a clipping exemption.
    await page.setContent(`<style>body{margin:0}form{display:flex;flex-direction:column;width:300px;height:260px;overflow:hidden}
      header{height:60px;flex:none}h2{font-size:14px;margin:0}.device-review-body{height:100px;overflow:auto;flex:none}
      footer{height:100px;display:flex;flex:none}input,button{height:44px;box-sizing:border-box}</style>
      <form id="device-duplication-form" class="device-review-dialog device-duplication-dialog">
      <header class="device-review-head"><h2>Duplicate Multiple Devices</h2><button type="button" class="device-review-close" data-action="close-modal">×</button></header>
      <div class="device-review-body"><div style="height:100px"></div><input id="duplicate-name"></div>
      <footer class="device-review-footer"><button type="button">Cancel</button><button type="submit">Create Devices</button></footer></form>`);
    const readDuplication=async()=> (await page.evaluate(inspect,{...deviceFixture,
      id:'duplication-scrollport',root:'#device-duplication-form',required:'#duplicate-name'})).failures;
    assert.deepEqual(await readDuplication(),[]);
    await page.locator('.device-review-close').evaluate(node=>node.removeAttribute('data-action'));
    assert.ok((await readDuplication()).some(f=>String(f.expected).includes('separate scrollable Device duplication')));
    await page.locator('.device-review-close').evaluate(node=>node.dataset.action='close-modal');
    await page.locator('.device-review-body').evaluate(node=>node.style.overflow='hidden');
    assert.ok((await readDuplication()).some(f=>f.expected==='no overlap'));
    await page.locator('.device-review-body').evaluate(node=>node.style.overflow='auto');
    assert.deepEqual(await readDuplication(),[]);

    await page.setContent('<form style="width:200px"><button>Save</button><input hidden></form>');
    const state={root:'form',role:'editor',required:'button',source:'fixture',stable:'editor',
      rules:()=>({input:{count:0,present:1},button:{reachable:true},':scope':{count:1}})};
    const wording=layoutSuite({caption:{...state,stable:null,rules:()=>({button:{title:true}})}});
    await page.locator('button').evaluate(el=>el.textContent='Back to Details');
    await wording.measure(page,'caption');
    assert.throws(()=>wording.finish(),/Back To Details/);
    await page.locator('button').evaluate(el=>el.textContent='Save');
    const missing=layoutSuite({first:state,second:state});
    await missing.measure(page,'first');
    assert.throws(()=>missing.finish(),/Missing required fixture second\/320\/dark/);
    const suite=layoutSuite({first:state,second:state,third:state});
    await suite.measure(page,'first');
    await page.locator('form').evaluate(el=>el.style.height='110px');
    await suite.measure(page,'second');
    const trapped=page.locator('button');
    await trapped.evaluate(el=>el.style.marginTop='140px');
    await page.locator('form').evaluate(el=>el.style.overflowY='hidden');
    const trappedRead=()=>page.evaluate(inspect,{...state,rules:state.rules(),width:390,theme:'light'});
    assert.ok((await trappedRead()).failures.some(f=>f.expected==='reachable action'));
    await page.locator('form').evaluate(el=>el.style.overflowY='auto');
    assert.deepEqual((await trappedRead()).failures,[]);
    assert.equal(await page.locator('form').evaluate(el=>el.scrollTop),0);
    await trapped.evaluate(el=>el.style.removeProperty('margin-top'));
    await page.locator('form').evaluate(el=>{el.style.width='210px';el.style.removeProperty('overflow-y');});
    await suite.measure(page,'third');
    assert.throws(()=>suite.finish(),error=>!error.message.includes('second') &&
      error.message.includes('"actual":210,"expected":200'));
    await page.locator('input').evaluate(el=>el.remove());
    await page.locator('button').evaluate(el=>el.style.width='230px');
    const broken=await page.evaluate(inspect,{...state,rules:state.rules(),width:390,theme:'light'});
    assert.ok(broken.failures.some(f=>f.expected==='DOM count 1'));
    assert.ok(broken.failures.some(f=>f.selector===':scope[0]' && f.actual===230));
  } finally { await browser.close(); }
})();
