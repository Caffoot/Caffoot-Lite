// Review a real uploaded backup, cancel it, then explicitly approve replacement.
const assert = require('node:assert/strict');
const {run, state, persisted} = require('../fixtures/browser-session.cjs');

async function checkImportPreview({page}) {
  const {layoutSuite}=require('../fixtures/ui-layout.cjs');
  const action={count:1,title:true,reachable:true};
  const panel=(root,required,rules)=>({role:'administrator',root,required,
    source:'interface/screens/migration.html',rules:()=>rules});
  const review=(required,extra)=>panel('#modal-content',required,{
    'h2':{count:1,title:true},'[data-legacy-import-action="cancel"]':action,...extra
  });
  const mountReview=review('[data-legacy-import-access-point-mount]',{'[data-legacy-import-action="choices"]':action});
  const approval=review('#legacy-import-replacement-confirmation:not(:checked)',{'[data-legacy-import-action="confirm"]':action});
  const layout=layoutSuite({
    picker:{...panel('.card:has([data-action="choose-legacy-inventory-file"])','[data-action="choose-legacy-inventory-file"]:enabled',
      {'[data-action="choose-legacy-inventory-file"]':action}),source:'interface/screens/settings.html'},
    mounting:mountReview,missing:mountReview,corrected:approval,unconfirmed:approval,
    rejected:review('#legacy-import-replacement-confirmation:focus[aria-invalid="true"]',{
      '#legacy-import-error-0':{count:1,contrast:true},'[data-legacy-import-action="confirm"]':action
    })
  });
  await page.evaluate(()=>switchTab('settings'));
  await page.locator('[role="tab"][data-action="select-settings-tab"][data-tab="data"]').click();
  await layout.measure(page,'picker');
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
  await page.route('**/api/import/preview',route=>route.abort('failed'));
  await page.locator('#import-file').setInputFiles({name:'fictional-unread-preview.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await page.getByText('Unable to review the import. Check the selected file and try again.',{exact:true}).waitFor();
  assert.deepEqual(await state(page),before);
  await page.unroute('**/api/import/preview');
  await upload(conflicting, 'mount-review.json');
  const mount = page.locator('[data-legacy-import-access-point-mount]');
  await mount.waitFor();
  await layout.measure(page,'mounting');
  await page.locator('[data-legacy-import-action="choices"]').click();
  assert.ok(await mount.isVisible());
  assert.equal(await mount.getAttribute('aria-describedby'),'legacy-import-error-0');
  assert.ok(await mount.evaluate(el=>el===document.activeElement && el.getAttribute('aria-invalid')==='true'));
  await layout.measure(page,'missing');
  assert.deepEqual(await state(page), before);
  assert.deepEqual(await mount.locator('option').evaluateAll(options=>options.filter(option=>option.value).map(option=>option.textContent)),
    ['Ceiling Mounted','Wall Mounted','Pole Mounted','On A Desk','On A Shelf','Unknown']);
  await mount.selectOption('On A Desk');
  assert.equal(await page.locator('#legacy-import-error-0').count(),0);
  assert.equal(await mount.getAttribute('aria-invalid'),null);
  await page.locator('[data-legacy-import-action="choices"]').click();
  await page.locator('#legacy-import-replacement-confirmation').waitFor();
  await layout.measure(page,'corrected');
  await page.locator('[data-legacy-import-action="cancel"]').click();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  assert.deepEqual(await state(page), before);
  await upload(backup, 'fictional-backup.json');
  await page.locator('#legacy-import-replacement-confirmation').waitFor();
  await layout.measure(page,'unconfirmed');
  assert.deepEqual(await state(page), before);
  await page.locator('[data-legacy-import-action="confirm"]').click();
  await layout.measure(page,'rejected');
  assert.deepEqual(await state(page), before);
  await page.locator('[data-legacy-import-action="cancel"]').click();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  assert.deepEqual(await state(page), before);
  layout.finish();
  return {upload,backup};
}

// Only the existing persistence test approves replacement, on its disposable database.
async function checkImport(session) {
  const {page}=session;
  const {upload,backup}=await checkImportPreview(session);
  await upload(backup, 'fictional-backup.json');
  await page.locator('#legacy-import-replacement-confirmation').check();
  await page.locator('[data-legacy-import-action="confirm"]').click();
  await persisted(page, inventory => inventory.devices.length === 1 && inventory.devices[0].name === 'Imported Printer', 'Approved import');
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.equal((await state(page)).devices[0].id, 'imported');
}

module.exports.checkImportPreview=checkImportPreview;
if (require.main === module) run(checkImport).catch(error => {console.error(error); process.exitCode = 1;});
