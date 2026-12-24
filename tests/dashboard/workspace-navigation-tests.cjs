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
      await page.evaluate(() => switchTab('dashboard'));
      for (const [section, title] of [['racks','Network Racks'], ['dashboard','Dashboard']]) {
        const button = page.locator('#sidebar [data-tab="'+section+'"]');
        await page.evaluate(() => window.scrollTo({top:400, behavior:'instant'}));
        assert.equal(await page.evaluate(() => scrollY), 400);
        const refreshed = page.waitForResponse(response => response.url().endsWith('/api/inventory/state'));
        if (section === 'racks') {
          await button.click();
        } else {
          await page.keyboard.press('Tab');
          await button.focus();
          assert.ok(await button.evaluate(item => item === document.activeElement && item.matches(':focus-visible')));
          await page.keyboard.press('Enter');
        }
        assert.ok((await refreshed).ok());
        await page.waitForFunction(title => document.getElementById('page-title').textContent === title, title);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        assert.equal(await page.evaluate(() => scrollY), 0, theme+' '+width+' '+title);
        assert.ok(await page.locator('#page-title').evaluate(item => {
          const box = item.getBoundingClientRect();
          return box.top >= 0 && box.bottom <= innerHeight && box.height > 0;
        }));
      }
      await page.evaluate(() => {
        window.scrollTo({top:200, behavior:'instant'});
        switchTab('dashboard');
      });
      assert.equal(await page.evaluate(() => scrollY), 200);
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

  await page.setViewportSize({width:1440,height:700});
  await page.evaluate(() => switchTab('account'));
  const email = page.locator('#account-email');
  await email.fill('draft@example.invalid');
  await page.evaluate(() => scrollTo({top:200, behavior:'instant'}));
  const racks = page.locator('#sidebar [data-tab="racks"]');
  await racks.click();
  await page.locator('#discard-dialog').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await email.inputValue(), 'draft@example.invalid');
  assert.deepEqual(await page.evaluate(() => [currentTab, scrollY]), ['account', 200]);
  await racks.click();
  await page.locator('#discard-dialog [data-action="discard-device-form-changes"]').click();
  await page.waitForFunction(() => currentTab === 'racks');
  assert.equal(await page.evaluate(() => scrollY), 0);

  await page.evaluate(() => {
    history.replaceState(null, '', '#racks');
    scrollTo({top:200, behavior:'instant'});
  });
  await page.locator('#sidebar [data-tab="dashboard"]').click();
  await page.waitForFunction(() => currentTab === 'dashboard');
  await page.evaluate(() => scrollTo({top:300, behavior:'instant'}));
  await page.goBack();
  await page.waitForFunction(() => currentTab === 'racks' && scrollY === 200);
  await page.goForward();
  await page.waitForFunction(() => currentTab === 'dashboard' && scrollY === 300);

  await page.evaluate(() => navigateToDeviceRack('visual-device-0'));
  await page.locator('[data-rack-device="visual-device-0"].rack-located-device:focus').waitFor();
  await page.waitForFunction(() => {
    const box = document.activeElement.getBoundingClientRect();
    return scrollY > 0 && box.top >= 0 && box.bottom <= innerHeight;
  });
}).catch(error => { console.error(error); process.exitCode = 1; });
