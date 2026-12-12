const assert = require('node:assert/strict');
const {inspect,coverage} = require('./ui-layout.cjs');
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
    // Model the actual searchable select structure and visually hidden native
    // source used by enhanceLongSelects. The visible control must still measure
    // 42px, and neither a missing nor a duplicate representation is acceptable.
    await page.setContent(`<style>
      body{margin:0}#rack-fixture{width:300px;background:white}
      select,button{box-sizing:border-box;width:100%;height:42px;display:block}
      .caffoot-search-native{position:absolute!important;width:1px!important;height:1px!important;min-height:1px!important;opacity:0!important;pointer-events:none!important}
      </style><div id="rack-fixture"><form><label>Location
      <select id="rack-location"><option>Test Room</option></select>
      </label></form></div>`);
    const locationControl = '#rack-location, #rack-location[data-caffoot-search="true"].caffoot-search-native + .caffoot-select-host > button.caffoot-search-trigger';
    const rackFixture = {id:'rack-location',role:'editor',root:'#rack-fixture',required:'form',
      width:390,theme:'light',cap:580,rules:{[locationControl]:{count:1,size:{height:42}}}};
    const readRack = async () => (await page.evaluate(inspect,rackFixture)).failures;
    const native = page.locator('#rack-location');
    assert.deepEqual(await readRack(),[]);
    await native.evaluate(node => {
      node.dataset.caffootSearch='true';
      node.classList.add('caffoot-search-native');
      node.insertAdjacentHTML('afterend','<div class="caffoot-select-host"><button type="button" class="caffoot-search-trigger">Test Room</button></div>');
    });
    const trigger = page.locator('.caffoot-search-trigger');
    assert.deepEqual(await readRack(),[]);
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
      <input type="date" class="caffoot-uk-date-source" data-caffoot-uk-date="true" id="original-date">
      <input type="text" class="caffoot-uk-date-text" id="visible-date">
      <button type="button" class="caffoot-uk-date-trigger" aria-label="Choose Date"></button>
      </span><input id="adjacent"></form>`);
    const dateFixture={id:'date',role:'editor',root:'form',required:'#visible-date',
      width:390,theme:'light',rules:{'#visible-date':{count:1}}};
    const readDate=async () => (await page.evaluate(inspect,dateFixture)).failures;
    const dateTrigger=page.locator('.caffoot-uk-date-trigger');
    const dateText=page.locator('#visible-date');
    assert.deepEqual(await readDate(),[]);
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

  } finally { await browser.close(); }
})();
