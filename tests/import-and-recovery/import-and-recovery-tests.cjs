// Review a real uploaded backup, cancel it, then explicitly approve replacement.
const assert = require('node:assert/strict');
const {run, state, persisted} = require('../fixtures/browser-session.cjs');

async function checkImport({page}) {
  const before = await state(page);
  const backup = {devices: [{id: 'imported', name: 'Imported Printer', type: 'Printer', mountType: 'Desktop', location: 'Office', primaryIp: ''}],
    subnets: [], vlans: [], racks: [], rackAccessories: [], ipAllocations: {},
    caffootBackup: {format: 'caffoot-inventory', schemaVersion: 1, app: 'Caffoot Lite', appVersion: '1.3.3', exportedAt: '2026-12-03T10:00:00Z'}};
  // A legacy Access Point must receive an explicit supported mounting choice before approval.
  const conflicting = {...backup,
    racks: [{id: 'legacy-rack', name: 'Fictional Legacy Rack', heightU: 42, widthMm: 600, depthMm: 800}],
    devices: [{...backup.devices[0], id: 'access-point', name: 'Imported Access Point', type: 'Access Point',
      mountType: 'Rack Mounted', rackId: 'legacy-rack', rackUStart: 2, rackUEnd: 2, rackUHeight: 1}]};
  async function upload(value, name) {
    const response = page.waitForResponse(r => r.url().endsWith('/api/import/preview') && r.request().method() === 'POST');
    await page.locator('#import-file').setInputFiles({name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(value))});
    const result = await response;
    assert.equal(result.status(), 200, await result.text());
  }
  await upload(conflicting, 'mount-review.json');
  const mount = page.locator('[data-legacy-import-access-point-mount]');
  await mount.waitFor();
  await page.locator('[data-legacy-import-action="choices"]').click();
  assert.ok(await mount.isVisible());
  assert.deepEqual(await state(page), before);
  assert.deepEqual(await mount.locator('option').evaluateAll(options=>options.filter(option=>option.value).map(option=>option.textContent)),
    ['Ceiling Mounted','Wall Mounted','Pole Mounted','On A Desk','On A Shelf','Unknown']);
  await mount.selectOption('On A Desk');
  await page.locator('[data-legacy-import-action="choices"]').click();
  await page.locator('#legacy-import-replacement-confirmation').waitFor();
  await page.locator('[data-legacy-import-action="cancel"]').click();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  assert.deepEqual(await state(page), before);
  await upload(backup, 'fictional-backup.json');
  await page.locator('#legacy-import-replacement-confirmation').waitFor();
  assert.deepEqual(await state(page), before);
  await page.locator('[data-legacy-import-action="confirm"]').click();
  assert.deepEqual(await state(page), before);
  await page.locator('[data-legacy-import-action="cancel"]').click();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  assert.deepEqual(await state(page), before);
  await upload(backup, 'fictional-backup.json');
  await page.locator('#legacy-import-replacement-confirmation').check();
  await page.locator('[data-legacy-import-action="confirm"]').click();
  await persisted(page, inventory => inventory.devices.length === 1 && inventory.devices[0].name === 'Imported Printer', 'Approved import');
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.equal((await state(page)).devices[0].id, 'imported');
}

if (require.main === module) run(checkImport).catch(error => {console.error(error); process.exitCode = 1;});
