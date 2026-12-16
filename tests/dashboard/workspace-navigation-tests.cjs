const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');

run(async ({page, context, address}) => {
  const session = await (await context.request.get(address + '/api/session')).json();
  for (const feature of ['it_assets','suppliers']) {
    const enabled = await context.request.post(address + '/api/settings/features', {
      headers: {Origin: address, 'X-CSRF-Token': session.csrf_token}, data: {feature, enabled: true}});
    assert.equal(enabled.status(), 200, await enabled.text());
  }
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('suppliers'));
  await page.locator('[data-supplier-action="supplier-form"]').first().click();
  await page.locator('#supplier-name').fill('Sample Supplier');
  await page.locator('[data-supplier-form] button[type="submit"]').click();
  await page.getByRole('heading',{name:'Sample Supplier',exact:true}).waitFor();
  for (const theme of ['light','dark']) {
    await page.evaluate(value => caffootSetTheme(value), theme);
    for (const width of [1440,390,320]) {
      await page.setViewportSize({width,height:900});
      for (const section of ['dashboard','devices','racks','ipam','it-assets','suppliers','users','settings','audit']) {
        await page.evaluate(section => switchTab(section), section);
        if (section === 'it-assets') await page.locator('nav[aria-label="IT Assets"]').waitFor();
        if (section === 'it-assets') await page.getByText('Loading Stock',{exact:true}).waitFor({state:'hidden'});
        if (section === 'suppliers') {
          const directory = page.locator('#supplier-directory-rows');
          await directory.or(page.locator('nav[aria-label="Supplier Details Tabs"]')).first().waitFor();
          if (await directory.isVisible()) await directory.getByRole('button',{name:'View',exact:true}).first().click();
          await page.locator('nav[aria-label="Supplier Details Tabs"]').waitFor({timeout:4000});
        }
        const strips = page.locator('#main-content :is(nav,.rack-subtabs):visible').filter({has:page.locator('button')});
        await strips.first().waitFor({timeout:4000});
        const count = await strips.count();
        if (section === 'devices' || section === 'racks') assert.ok(count >= 2, section);
        for (const strip of await strips.all()) {
          const buttons = strip.locator(':scope > button:visible');
          const geometry = await strip.evaluate(nav => {
            const visible = [...nav.children].filter(item => item.getClientRects().length);
            const bounds = nav.getBoundingClientRect();
            return [nav.getAttribute('aria-label'),nav.clientWidth,nav.scrollWidth,
              Math.min(...visible.map(item => item.offsetHeight)),
              visible.every(item => {
                const box = item.getBoundingClientRect();
                return box.left >= bounds.left - 1 && box.right <= bounds.right + 1 &&
                  box.bottom <= bounds.bottom + 1 && box.right <= innerWidth;
              }),new Set(visible.map(item => item.offsetTop)).size];
          });
          console.log(theme,width,section,...geometry);
          if (width === 1440) assert.equal(geometry[5], 1);
          if (width <= 700) {
            assert.ok(geometry[1] >= geometry[2] && geometry[3] >= 44 && geometry[4], JSON.stringify(geometry));
            await buttons.last().focus();
            assert.ok(await buttons.last().evaluate(item => item === document.activeElement && item.parentElement.scrollLeft === 0));
          }
        }
      }
      if (width <= 700) {
        await page.evaluate(() => switchTab('devices'));
        await page.getByRole('tab',{name:'Device Inventory',exact:true}).focus();
        await page.keyboard.press('Enter');
        await page.locator('[data-device-panel="inventory"]').waitFor();
        const table = page.locator('.device-table-scroll:visible').first();
        assert.ok(await table.evaluate(wrapper => {
          wrapper.scrollLeft = 60;
          return wrapper.scrollLeft > 0 && window.scrollX === 0;
        }));
        await page.evaluate(() => {activeDeviceDetailsTab='overview';});
      }
    }
  }
}).catch(error => { console.error(error); process.exitCode = 1; });
