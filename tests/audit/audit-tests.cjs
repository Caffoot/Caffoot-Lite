// Check the rendered history, keyboard dismissal and the actual downloaded export.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {run} = require('../fixtures/browser-session.cjs');

async function checkAudit({page}) {
  // Recorded names must be shown safely even after the live record has changed.
  const events = [
    {at: '2026-12-03T10:00:00Z', actor: 'Recorded owner', outcome: 'Succeeded', reason: 'Inventory saved',
      changes: [{kind: 'Device', action: 'Updated', label: 'Old label', fields: ['name', 'status'],
        recordSubject: {kind: 'Device', id: 'reusable-id', name: '<img src=x onerror=alert(1)>'},
        before: {name: 'Old name', status: 'Active'}, after: {name: 'New name', status: 'Active'}}]},
    {at: '2026-12-02T10:00:00Z', reason: 'Account changed', changes: [
      {kind: 'Account', action: 'Disabled', label: 'Reader', fields: ['Active'],
        recordSubject: {kind: 'Account', id: '2', name: 'Recorded reader'}, before: {active: true}, after: {active: false}}]}
  ];
  await page.route('**/api/inventory/state', async route => {
    const response = await route.fetch();
    const inventory = await response.json();
    await route.fulfill({response, json: {...inventory, changeHistory: events}});
  });
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('audit'));
  assert.equal(await page.locator('#main-content .audit-tabs [aria-selected="true"]').count(), 1);
  assert.equal(await page.locator('#main-content .subnav, #sidebar .subnav').count(), 0);
  await page.locator('.section-heading h2').filter({hasText: 'Recent activity'}).waitFor({state:'visible'});
  // Shared heading typography and spacing, with the existing narrow wrapping and theme colours.
  const heading = page.locator('.section-heading').filter({has: page.getByRole('heading', {name: 'Recent activity', exact: true})});
  const viewport = page.viewportSize();
  const originalTheme = await page.evaluate(() => caffootThemePreference());
  for (const theme of ['light', 'dark']) {
    await page.evaluate(theme => caffootSetTheme(theme), theme);
    await heading.waitFor({state:'visible'});
    for (const width of [731, 730]) {
      await page.setViewportSize({width, height: viewport.height});
      const actual = await heading.evaluate(el => {
        const box = getComputedStyle(el), title = getComputedStyle(el.querySelector('h2')), description = getComputedStyle(el.querySelector('p'));
        return [title.fontSize, description.fontSize, box.gap, box.marginBottom, description.lineHeight, box.flexWrap, title.color, description.color];
      });
      assert.deepEqual(actual, ['18px', '13px', '12px', '15px', '19.5px', width <= 730 ? 'wrap' : 'nowrap',
        theme === 'dark' ? 'rgb(241, 245, 249)' : 'rgb(38, 61, 85)',
        theme === 'dark' ? 'rgb(192, 205, 221)' : 'rgb(115, 136, 154)']);
    }
  }
  await page.setViewportSize(viewport);
  await page.evaluate(theme => caffootSetTheme(theme), originalTheme);
  await heading.waitFor({state:'visible'});
  assert.equal(await page.locator('#main-content .group-title').count(), 0);
  const rows = page.locator('#activity-results tr[data-audit-index]');
  assert.equal(await rows.count(), 2);
  assert.equal(await page.locator('.audit-screen img').count(), 0);
  await page.getByLabel('Search actor, record or event').fill('newly absent record');
  assert.ok(await page.locator('#audit-no-matches').isVisible());
  await page.locator('[data-action="audit-reset-filters"]').click();
  await page.getByLabel('Area', {exact: true}).selectOption('Devices');
  assert.equal(await rows.filter({visible: true}).count(), 1);
  const details = page.locator('#activity-results tr[data-area="Devices"] [data-action="audit-view-detail"]');
  await details.click();
  const dialog = page.getByRole('dialog', {name: 'Device updated'});
  assert.ok(await dialog.isVisible());
  assert.match(await dialog.innerText(), /Old name[\s\S]*New name/);
  assert.ok(await page.getByRole('button', {name: 'Close event details'}).evaluate(button => button === document.activeElement));
  await page.keyboard.press('Escape');
  assert.ok(await details.evaluate(button => button === document.activeElement));
  await page.locator('[data-action="audit-reset-filters"]').click();
  await page.getByLabel('Action', {exact: true}).selectOption('Disabled');
  assert.equal(await rows.filter({visible: true}).count(), 1);
  assert.match(await rows.filter({visible: true}).innerText(), /Recorded reader/);
  await page.locator('[data-action="audit-reset-filters"]').click();
  await page.getByLabel('Performed by').selectOption('unknown');
  assert.equal(await rows.filter({visible: true}).count(), 1);
  await page.locator('#tab-assets').click();
  assert.equal(await page.locator('#tab-assets').getAttribute('aria-selected'), 'true');
  await page.getByLabel('Find a record').fill('Recorded reader');
  assert.equal(await page.locator('#asset-list .asset-item').count(), 1);
  assert.match(await page.locator('#asset-timeline').innerText(), /Recorded reader/);
  const downloadPromise = page.waitForEvent('download');
  await page.locator('[data-action="export-audit"]').click();
  const download = await downloadPromise;
  assert.match(download.suggestedFilename(), /^caffoot_lite_audit_.*\.json$/);
  const exported = JSON.parse(await fs.readFile(await download.path(), 'utf8'));
  assert.deepEqual(exported.events, events);
  assert.ok(Number.isFinite(Date.parse(exported.exportedAt)));
}

if (require.main === module) run(checkAudit).catch(error => {console.error(error); process.exitCode = 1;});
