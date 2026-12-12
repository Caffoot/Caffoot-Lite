// Exercise the signed-in event in the disposable inventory.
const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');

run(async ({page}) => {
  await page.addScriptTag({path:process.env.CAFFOOT_AXE_SOURCE || require.resolve('axe-core/axe.min.js')});
  for (const theme of ['light','dark']) {
    await page.evaluate(value => caffootSetTheme(value), theme);
    for (const width of [320,390,1440]) {
      await page.setViewportSize({width,height:950});
      await page.evaluate(() => switchTab('dashboard'));
      const icons = page.locator('.db-metric-head .iconwrap:visible');
      await icons.first().waitFor();
      assert.ok(await icons.evaluateAll(items => items.every(item =>
        item.getBoundingClientRect().right <= item.closest('.db-metric').getBoundingClientRect().right)));
      await page.evaluate(() => switchTab('audit'));
      const action = page.locator('[data-action="export-audit"]');
      await action.waitFor();
      assert.ok(await action.evaluate(button => button.getBoundingClientRect().right <= innerWidth &&
        document.documentElement.scrollWidth <= innerWidth));
      const details = page.locator('#activity-results [data-action="audit-view-detail"]:visible').first();
      await details.focus();
      await page.keyboard.press('Enter');
      await page.locator('.detail-meta').waitFor();
      const result = await page.evaluate(async () => {
        const scan = await axe.run('.audit-modal', {runOnly:['color-contrast']});
        return {
          violations:scan.violations.flatMap(rule => rule.nodes.map(node => [node.target,node.failureSummary])),
          incomplete:scan.incomplete.flatMap(rule => rule.nodes.map(node => node.target)),
          passed:scan.passes.flatMap(rule => rule.nodes.map(node => node.target.join(' ')))
        };
      });
      console.log(theme,width,result.incomplete);
      assert.deepEqual(result.violations, []);
      assert.ok(result.passed.some(selector => selector.includes('small')));
      assert.ok(result.passed.some(selector => selector.includes('detail-description')));
      await page.keyboard.press('Escape');
      assert.ok(await details.evaluate(button => button === document.activeElement));
    }
  }
}).catch(error => {console.error(error); process.exitCode = 1;});
