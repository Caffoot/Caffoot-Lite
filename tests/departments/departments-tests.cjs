// Check Department forms and the browser's separate, permission-aware detail panels.
const assert = require('node:assert/strict');
const {run, prepareStaffEquipment} = require('../fixtures/browser-session.cjs');

async function checkDepartments({page, context, address, department, other}) {
  await page.evaluate(() => switchTab('departments'));
  await page.locator(`[data-staff-action="department-details"][data-id="${department.id}"]`).click();
  await page.getByRole('tab', {name: 'Overview', exact: true}).waitFor();
  await page.getByRole('tab', {name: 'Staff Members', exact: true}).click();
  assert.match(await page.locator('#department-panel-staff').innerText(), /Morgan Reed/);
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.getByRole('tab', {name: 'Equipment', exact: true}).getAttribute('aria-selected'), 'true');
  // A person's own laptop is not equipment shared with their Department.
  assert.ok(!(await page.locator('#department-panel-equipment').innerText()).includes('Fictional Personal Laptop'));
  await page.keyboard.press('End');
  assert.equal(await page.getByRole('tab', {name: 'History', exact: true}).getAttribute('aria-selected'), 'true');
  await page.getByRole('button', {name: 'Manage Department', exact: true}).click();
  await page.getByLabel('Department Name *', {exact: true}).fill('Unsaved name');
  await page.keyboard.press('Escape');
  assert.equal((await (await context.request.get(`${address}/api/departments/${department.id}`)).json()).department.name, department.name);
  await page.getByRole('button', {name: 'Manage Department', exact: true}).click();
  await page.getByLabel('Department Name *', {exact: true}).fill('Fictional Renamed Operations');
  await page.getByRole('button', {name: 'Save Department', exact: true}).click();
  await page.getByRole('heading', {name: 'Fictional Renamed Operations', exact: true}).waitFor();
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('departments'));
  assert.ok(await page.getByText('Fictional Renamed Operations', {exact: true}).first().isVisible());
  // A response arriving after Back must not reopen the Department that was left.
  let releaseResponse;
  const delayed = new Promise(resolve => {releaseResponse = resolve;});
  const routePattern = `**/api/departments/${other.id}`;
  await page.route(routePattern, async route => {await delayed; await route.continue();});
  const requested = page.waitForRequest(routePattern);
  await page.locator(`[data-staff-action="department-details"][data-id="${other.id}"]`).click();
  await requested;
  await page.getByRole('button', {name: 'Back To Departments', exact: true}).click();
  const response = page.waitForResponse(routePattern);
  releaseResponse();
  await response;
  await page.unroute(routePattern);
  assert.equal(await page.locator('.department-details').count(), 0);
  assert.ok(await page.getByRole('button', {name: 'Add Department', exact: true}).isVisible());
}

if (require.main === module) run(checkDepartments, {prepare: prepareStaffEquipment}).catch(error => {console.error(error); process.exitCode = 1;});
