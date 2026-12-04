// Check receipt controls, exact stock summaries and accessible report drill-downs.
const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');

async function checkStock({page, context, address}) {
  const session = await (await context.request.get(address + '/api/session')).json();
  const enabled = await context.request.post(address + '/api/settings/features', {
    headers: {Origin: address, 'X-CSRF-Token': session.csrf_token}, data: {feature: 'it_assets', enabled: true}});
  assert.equal(enabled.status(), 200, await enabled.text());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('it-assets'));
  await page.locator('#stock-tab-receive').click();
  const form = page.locator('#stock-receipt-form');
  await form.waitFor();
  await page.locator('#stock-category').selectOption('Mouse');
  await page.locator('#stock-model').fill('Fictional Mouse');
  await page.locator('#stock-quantity').fill('5');
  await form.locator('[name="itemsChecked"]').check();
  await form.locator('[name="conditionChecked"]').check();
  await page.locator('#stock-readyQuantity').fill('3');
  assert.equal(await page.locator('[data-stock-summary="awaiting"]').innerText(), '2');
  await form.locator('button[type="submit"]').click();
  await page.waitForFunction(() => !document.getElementById('stock-receipt-form'));
  await page.locator('#stock-tab-overview').click();
  await page.locator('#stock-overview').waitFor();
  assert.match(await page.locator('.stock-readiness-donut').getAttribute('aria-label'), /3 ready and 2 awaiting/);
  await page.getByText('Equipment Distribution — Data Table', {exact: true}).click();
  assert.ok(await page.getByRole('cell', {name: '5', exact: true}).first().isVisible());
  await page.locator('[data-stock-action="report-drill"][data-status="ready"]').first().click();
  assert.equal(await page.locator('#stock-tab-inventory').getAttribute('aria-selected'), 'true');
  assert.match(await page.locator('#stock-panel').innerText(), /Dashboard selection/);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('it-assets'));
  await page.locator('#stock-tab-overview').click();
  const reportResponse = page.waitForResponse(response => response.url().includes('/api/it-assets/report') && response.url().includes('90'));
  await page.locator('#stock-report-days').selectOption('90');
  assert.equal((await reportResponse).status(), 200);
  // Use the receipt already recorded above for the complete circulation journey.
  const stock = async () => {
    const response = await context.request.get(address + '/api/it-assets/stock');
    assert.equal(response.status(), 200, await response.text());
    return response.json();
  };
  const item = (await stock()).items.find(row => row.model === 'Fictional Mouse');
  assert.ok(item);
  const recipientResponse = await context.request.post(address + '/api/departments', {
    headers: {Origin: address, 'X-CSRF-Token': session.csrf_token}, data: {name: 'Fictional Stock Department'}});
  assert.equal(recipientResponse.status(), 200, await recipientResponse.text());
  const recipient = (await recipientResponse.json()).department;
  await page.locator('#stock-tab-issue').click();
  await page.locator('#stock-issueItem').selectOption(String(item.id));
  await page.locator('#stock-recipientKind').selectOption('department');
  await page.locator('#stock-recipientId').selectOption(String(recipient.id));
  const issueForm = page.locator('#stock-issue-form');
  await page.locator('#stock-issueQuantity').fill('4');
  assert.ok(await issueForm.locator('[type="submit"]').isDisabled());
  await page.locator('#stock-issueQuantity').fill('2');
  const beforeIssue = await stock();
  await page.getByRole('button', {name: 'Issue Equipment', exact: true}).click();
  const confirmation = page.locator('#stock-issue-confirmation');
  await confirmation.waitFor();
  assert.match(await confirmation.innerText(), /Fictional Stock Department/);
  assert.match(await confirmation.innerText(), /Quantity\s+2/);
  assert.deepEqual(await stock(), beforeIssue);
  await confirmation.getByRole('button', {name: 'Back To Edit', exact: true}).click();
  assert.equal(await page.locator('#stock-issueQuantity').inputValue(), '2');
  await page.getByRole('button', {name: 'Issue Equipment', exact: true}).click();
  const issueSaved = page.waitForResponse(r => r.url() === address + '/api/it-assets/issue' && r.request().method() === 'POST');
  await confirmation.getByRole('button', {name: 'Confirm Issue', exact: true}).click();
  assert.equal((await issueSaved).status(), 200);
  await page.waitForFunction(() => document.getElementById('stock-tab-inventory')?.getAttribute('aria-selected') === 'true');
  let data = await stock();
  const issue = data.issues.find(row => row.stockItemId === item.id);
  assert.equal(issue.outstanding, 2);
  assert.equal(data.items.find(row => row.id === item.id).balances.readyToIssue, 1);
  // Return one unit to preparation, then confirm the actual working check.
  await page.locator('#stock-tab-return').click();
  await page.locator('#stock-returnSource').selectOption('stock:' + issue.id);
  await page.locator('#stock-quantityReturned').fill('1');
  const returnForm = page.locator('#stock-return-form');
  assert.ok(await returnForm.locator('[data-stock-wipe]').isHidden());
  const returnSaved = page.waitForResponse(r => r.url() === address + '/api/it-assets/return' && r.request().method() === 'POST');
  await returnForm.locator('[type="submit"]').click();
  assert.equal((await returnSaved).status(), 200);
  await page.waitForFunction(() => document.getElementById('stock-tab-inventory')?.getAttribute('aria-selected') === 'true');
  data = await stock();
  assert.equal(data.items.find(row => row.id === item.id).stateBalances.awaitingPreparation, 1);
  assert.equal(data.issues.find(row => row.id === issue.id).outstanding, 1);
  await page.locator('[data-stock-action="details"][data-id="' + item.id + '"]').last().click();
  const preparation = page.locator('#stock-preparation-form');
  await preparation.waitFor();
  assert.equal(await preparation.evaluate(form => form.checkValidity()), false);
  await preparation.locator('[name="cleanedWorking"]').check();
  const prepared = page.waitForResponse(r => r.url() === address + '/api/it-assets/preparation' && r.request().method() === 'POST');
  await preparation.locator('[type="submit"]').click();
  assert.equal((await prepared).status(), 200);
  await page.waitForFunction(() => document.getElementById('stock-tab-inventory')?.getAttribute('aria-selected') === 'true');
  data = await stock();
  assert.equal(data.items.find(row => row.id === item.id).balances.readyToIssue, 2);
  assert.equal(data.items.find(row => row.id === item.id).balances.physicallyHeld, 4);
  // Write off the remaining issued unit without creating a false return.
  await page.locator('#stock-tab-writeoff').click();
  await page.locator('#stock-writeOffTarget').selectOption('issue:' + issue.id);
  await page.locator('#stock-writeOffReason').fill('Fictional damaged equipment');
  const writtenOff = page.waitForResponse(r => r.url() === address + '/api/it-assets/write-off' && r.request().method() === 'POST');
  await page.locator('#stock-writeoff-form [type="submit"]').click();
  assert.equal((await writtenOff).status(), 200);
  await page.waitForFunction(() => document.getElementById('stock-tab-inventory')?.getAttribute('aria-selected') === 'true');
  data = await stock();
  assert.equal(data.items.find(row => row.id === item.id).stateBalances.writtenOff, 1);
  assert.equal(data.items.find(row => row.id === item.id).balances.physicallyHeld, 4);
  assert.equal(data.movements.filter(row => row.kind === 'returned').length, 1);
  // A correction previews later movement impacts without editing the original journal.
  const original = data.movements.find(row => row.kind === 'issued');
  await page.locator('#stock-tab-movements').click();
  await page.locator('[data-stock-action="correct-movement"][data-id="' + original.entryId + '"]').click();
  const correction = page.locator('#stock-correction-form');
  await correction.waitFor();
  const submit = correction.locator('[type="submit"]');
  assert.ok(await submit.isDisabled());
  await page.locator('#stock-correctionReason').fill('Fictional allocation record checked');
  await page.locator('#stock-correctedQuantity').fill('1');
  await page.waitForFunction(() => {
    const form = document.getElementById('stock-correction-form');
    return form?.dataset.previewCompleted && JSON.parse(form.dataset.previewCompleted).correctedQuantity === 1;
  });
  assert.ok(await submit.isDisabled());
  await page.locator('#stock-correctedQuantity').fill('3');
  await page.waitForFunction(() => {
    const form = document.getElementById('stock-correction-form');
    return form?.dataset.previewCompleted && JSON.parse(form.dataset.previewCompleted).correctedQuantity === 3;
  });
  assert.ok(await submit.isEnabled());
  assert.deepEqual(await stock(), data);
  const corrected = page.waitForResponse(r => r.url() === address + '/api/it-assets/corrections' && r.request().method() === 'POST');
  await submit.click();
  assert.equal((await corrected).status(), 200);
  await page.waitForFunction(() => document.getElementById('stock-correction-details')?.textContent.includes('2 → 3'));
  const final = await stock();
  assert.equal(final.movements.find(row => row.entryId === original.entryId).quantity, 2);
  assert.equal(final.movements.find(row => row.entryId === original.entryId).effectiveQuantity, 3);
}

if (require.main === module) run(checkStock).catch(error => {console.error(error); process.exitCode = 1;});
