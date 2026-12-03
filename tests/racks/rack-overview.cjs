// Functional browser checks for racks.

"use strict";

"use strict";

async function verifyEmptyRackOverview({page}){const {state}=require('../fixtures/browser-session.cjs');
  await page.locator('#sidebar [data-action="tab-racks"]').click();
  await page.locator('#main-content [data-action="select-rack-section"][data-section-tab="overview"]').click();
  await page.locator('#main-content .racks-grid#rack-overview-stats').waitFor();
  assert.equal(await page.locator('#main-content .rack-stat').count(),4,
    'Approved Network Racks Overview must show four live totals');
  const beforeRackNavigation=await state(page);
  const originalTheme=await page.evaluate(()=>caffootThemePreference());
  const originalViewport=page.viewportSize();
  // Measure settled layout, as in the original #305 visual test.
  const layoutStyle=await page.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}'});
  for(const width of [1440,390])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:width===390?844:950});
    await page.evaluate(theme=>{caffootSetTheme(theme);activeDeviceDetailsTab='overview';deviceIntelligenceTab='overview';switchTab('devices');},theme);
    const deviceLayout=await measureOverview(page,true);
    await page.evaluate(()=>{v13RackSection='overview';switchTab('racks');});
    await checkRackOverview(page,['0','0U','0','0'],0,deviceLayout);
    const lastTab=page.locator('.racks-panel[data-panel="overview"] > .rack-subtabs [data-tab="locations"]');
    await lastTab.focus();
    assert.ok(await lastTab.evaluate(e=>{const a=e.getBoundingClientRect(),b=e.parentElement.getBoundingClientRect();return a.left>=b.left-1&&a.right<=b.right+1;}),'Last Rack subtab remains reachable');
    const firstTab=page.locator('.racks-panel[data-panel="overview"] > .rack-subtabs [data-tab="capacity"]');
    await firstTab.focus();await page.keyboard.press('Enter');
    await page.waitForFunction(()=>v13RackOverviewTab==='capacity');
    assert.equal(await firstTab.getAttribute('aria-pressed'),'true');
  }
  await layoutStyle.evaluate(element=>element.remove());
  await page.setViewportSize(originalViewport);
  await page.evaluate(theme=>caffootSetTheme(theme),originalTheme);
  assert.deepEqual(await state(page),beforeRackNavigation,'Rack Overview checks must not save inventory');
  await page.locator('#main-content [data-action="select-rack-section"][data-section-tab="inventory"]').click();
  await page.locator('#main-content .rack-directory').waitFor();
}

const assert=require('node:assert/strict');
async function measureOverview(page,devices){
 return page.evaluate(devices=>{
  const root=document.getElementById('main-content');
  const rect=selector=>root.querySelector(selector).getBoundingClientRect();
  const heading=rect(devices?'.intelligence-heading':'.racks-panel[data-panel="overview"] .racks-hub-bar');
  const tabs=rect(devices?'.intelligence-pills':'.racks-panel[data-panel="overview"] > .rack-subtabs');
  const grid=root.querySelector(devices?'.intelligence-panel[data-insight-panel="overview"] .intelligence-grid':'#rack-overview-stats');
  const metrics=grid.getBoundingClientRect();
  const insights=root.querySelector(devices?'.intelligence-panel[data-insight-panel="overview"] > .intelligence-two':'#rack-overview-insights');
  const style=getComputedStyle(grid);
  const groups=devices?[insights]:[insights,...insights.querySelectorAll('.rack-overview-stack,.rack-overview-grid')];
  return {mainGap:heading.top-rect(devices?'.device-tabs':'.racks-tabs').bottom,
   headingGap:tabs.top-heading.bottom,stripHeight:tabs.height,metricsGap:metrics.top-tabs.bottom,
   insightsGap:insights.getBoundingClientRect().top-metrics.bottom,
   rowGap:parseFloat(style.rowGap),columnGap:parseFloat(style.columnGap),
   groupGaps:groups.map(e=>parseFloat(getComputedStyle(e).gap)),overflow:document.documentElement.scrollWidth>innerWidth};
 },devices);
}
function assertOverviewLayout(reference,actual){
 for(const key of ['mainGap','headingGap','stripHeight','metricsGap','insightsGap','rowGap','columnGap'])
  assert.ok(Math.abs(actual[key]-reference[key])<.1,`Rack Overview ${key}: ${actual[key]} vs Devices ${reference[key]}`);
 assert.ok(actual.groupGaps.every(g=>g===reference.groupGaps[0]),'Rack insight groups match Device spacing');
 assert.equal(actual.overflow,false,'Rack Overview must fit the viewport');
}

async function checkRackOverview(page,expected,occupied,reference){
  const tabs=page.locator('#main-content .racks-panel[data-panel="overview"] > .rack-subtabs');
  const cards=page.locator('#rack-overview-stats > .rack-stat');
  const insights=page.locator('#rack-overview-insights');
  const headings={capacity:['Combined face utilisation','Front vs rear occupancy','Largest contiguous free space','Understanding available rack space'],
    equipment:['Mounted equipment by type','Devices and accessories by rack','How to read these charts'],
    locations:['Racks by location','Mounted devices by location','How to read location charts']};
  for(const tab of ['capacity','equipment','locations']){
    await tabs.locator(`[data-tab="${tab}"]`).click();
    await page.waitForFunction(tab=>v13RackOverviewTab===tab,tab);
    assert.equal(await tabs.locator(`[data-tab="${tab}"]`).getAttribute('aria-pressed'),'true');
    assert.deepEqual(await cards.locator('.metric-name').allTextContents(),['Total racks','Physical rack capacity','Mounted devices','Rack accessories']);
    assert.deepEqual(await cards.locator('strong').allTextContents(),expected);
    for(const card of await cards.all())assert.ok(await card.isVisible());
    assert.deepEqual(await insights.locator('h3').allTextContents(),headings[tab]);
    if(tab==='capacity')assert.ok(await insights.getByRole('img',{name:`${occupied} of ${2*parseInt(expected[1],10)} rack units occupied`,exact:true}).isVisible());
    if(tab==='equipment'&&expected[0]==='1'){
      const charts=insights.locator('.rack-overview-grid > div');
      assert.deepEqual(await charts.nth(0).locator('strong').allTextContents(),[expected[2]]);
      assert.deepEqual(await charts.nth(1).locator('strong').allTextContents(),expected.slice(2));
    }
    if(tab==='locations'&&expected[0]==='1'){
      const charts=insights.locator('.rack-overview-grid > div');
      assert.deepEqual(await charts.nth(0).locator('strong').allTextContents(),[expected[0]]);
      assert.deepEqual(await charts.nth(1).locator('strong').allTextContents(),[expected[2]]);
    }
    if(reference)assertOverviewLayout(reference,await measureOverview(page,false));
  }
}

module.exports={measureOverview,assertOverviewLayout,checkRackOverview};

"use strict";

"use strict";

async function verifyRacksSectionNavigation(session) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    root,
    address,
    python: py,
    mfaCode,
    state,
    persisted
  } = require('../fixtures/browser-session.cjs');
  const {
    openStaffAccount,
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    tmp,
    credentials
  } = session;
  const out = tmp,
    output = tmp,
    folder = tmp,
    errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const {
    verifySectionNavigation
  } = require('../settings/navigation.cjs');
  await verifySectionNavigation({
    ...session,
    out: tmp,
    screen: 'racks'
  });
  assert.deepEqual(errors, []);
}

"use strict";

async function verifyRackHeadingSpacing(session) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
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
    tmp,
    credentials
  } = session;
  const out = tmp,
    results = [],
    measurements = [],
    errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const go = async tab => page.evaluate(tab => {
    closeModal(true);
    switchTab(tab);
  }, tab);
  async function dismiss() {
    await page.locator('#modal-content .app-modal-close').first().click();
    if (await page.locator('#discard-dialog').isVisible()) await page.locator('[data-action="discard-device-form-changes"]').click();
    await page.locator('#modal-container').waitFor({
      state: 'hidden'
    });
  }
  async function height(selector) {
    const el = page.locator(selector).first();
    await el.waitFor();
    const value = await el.evaluate(e => {
      if (e.classList.contains('caffoot-search-native')) e = e.nextElementSibling.querySelector('.caffoot-search-trigger');
      return {
        height: e.getBoundingClientRect().height,
        font: getComputedStyle(e).fontFamily,
        padding: getComputedStyle(e).padding,
        border: getComputedStyle(e).borderColor
      };
    });
    assert.equal(Math.round(value.height), 42, 'Approved-derived single-line height: ' + selector);
    return value;
  }
  async function checkLayout(name) {

    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No document overflow: ' + name);
    const modal = page.locator('#modal-content:visible,.users-management-modal .modal').first();
    let modalBounds = null;
    if (await modal.count()) {
      modalBounds = await modal.evaluate(e => {
        const r = e.getBoundingClientRect();
        return {
          x: r.x,
          y: r.y,
          width: r.width,
          height: r.height,
          viewportHeight: innerHeight
        };
      });
      assert.ok(modalBounds.y >= -1 && modalBounds.y + modalBounds.height <= modalBounds.viewportHeight + 1, 'Modal must stay within the actual viewport: ' + name);
    }
    console.log('Checked', name);
  }
  for (const width of [1440, 390]) {
    await page.setViewportSize({
      width,
      height: width === 1440 ? 950 : 844
    });
    await go('racks');
    await page.locator('[data-action="select-rack-section"][data-section-tab="overview"]').click();
    const rackGap = await page.evaluate(() => Math.round(document.querySelector('.racks-hub-bar').getBoundingClientRect().top - document.querySelector('.racks-tabs').getBoundingClientRect().bottom));
    assert.equal(rackGap, 21, 'Rack Overview must use the single pinned 21px inset');
    await checkLayout('02-rack-overview-' + width);
  }
  assert.deepEqual(errors, []);
}

const {run,prepareStaffEquipment}=require('../fixtures/browser-session.cjs');

async function runAll(){
const failures=[];
for(const check of [
async()=>{await run(verifyEmptyRackOverview,{profile:'empty'});},
async()=>{await run(verifyRacksSectionNavigation,{});},
async()=>{await run(verifyRackHeadingSpacing);}
]){try{await check();}catch(error){console.error(error);failures.push(error);}}
if(failures.length)throw new AggregateError(failures,'Feature browser checks failed');
}
if(require.main===module)runAll().catch(error=>{console.error(error);process.exitCode=1;});
