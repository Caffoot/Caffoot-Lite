// Review a real uploaded backup, cancel it, then explicitly approve replacement.
const assert = require('node:assert/strict');
const {run, state, persisted} = require('../fixtures/browser-session.cjs');

async function checkImport({page}) {
  const before = await state(page);
  const backup = {devices: [{id: 'imported', name: 'Imported Printer', type: 'Printer', mountType: 'Desktop', location: 'Office', primaryIp: ''}],
    subnets: [], vlans: [], racks: [], rackAccessories: [], ipAllocations: {},
    caffootBackup: {format: 'caffoot-inventory', schemaVersion: 1, app: 'Caffoot Lite', appVersion: '1.3.3', exportedAt: '2026-12-03T10:00:00Z'}};
  const upload = () => page.locator('#import-file').setInputFiles({name: 'fictional-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup))});
  await upload();
  await page.locator('#next-import-replace-approval').waitFor();
  assert.deepEqual(await state(page), before);
  await page.locator('[data-next-import-action="confirm"]').click();
  assert.deepEqual(await state(page), before);
  await page.locator('[data-next-import-action="cancel"]').click();
  assert.deepEqual(await state(page), before);
  await upload();
  await page.locator('#next-import-replace-approval').check();
  await page.locator('[data-next-import-action="confirm"]').click();
  await persisted(page, inventory => inventory.devices.length === 1 && inventory.devices[0].name === 'Imported Printer', 'Approved import');
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.equal((await state(page)).devices[0].id, 'imported');
}

if (require.main === module) run(checkImport).catch(error => {console.error(error); process.exitCode = 1;});
