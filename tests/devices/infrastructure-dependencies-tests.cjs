// Exercise the approved dependency form and both views with real HTTPS and SQLite.
const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');

async function checkInfrastructureDependencies({page, context, address}) {
  const session = await (await context.request.get(address + '/api/session')).json();
  const headers = {Origin: address, 'X-CSRF-Token': session.csrf_token};
  const endpoint = address + '/api/devices/dependencies';
  const readDependencies = async () => {
    const response = await context.request.get(endpoint);
    assert.equal(response.status(), 200);
    return (await response.json()).dependencies;
  };
  const device = id => ({
    id, name: id, type: id === 'Fictional Laptop' ? 'Laptop' : 'Switch',
    mountType: id === 'Fictional Laptop' ? 'Not Applicable' : 'Desktop', location: 'Office'
  });
  const source = 'Fictional Source';
  const target = 'Fictional Target';
  for (const id of [source, target, 'Fictional Laptop']) {
    const response = await context.request.post(address + '/api/devices/create', {headers, data: {record: device(id)}});
    assert.equal(response.status(), 200, await response.text());
  }
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  async function openDependencies(id) {
    await page.evaluate(deviceId => openDeviceDetailView(deviceId), id);
    await page.getByRole('tab', {name: 'Dependencies', exact: true}).click();
    await page.locator('#device-details-panel-dependencies [role="status"]').waitFor({state: 'hidden'});
  }
  await page.evaluate(() => openDeviceDetailView('Fictional Laptop'));
  assert.equal(await page.getByRole('tab', {name: 'Dependencies', exact: true}).count(), 0);
  await openDependencies(source);
  await page.getByRole('button', {name: 'Add Dependency', exact: true}).click();
  const form = page.locator('#device-dependency-form');
  assert.deepEqual(await form.locator('label').allTextContents(), [
    'Depends On', 'Dependency Type (Optional)', 'Notes (Optional)'
  ]);
  assert.equal(await form.getByLabel('Depends On').locator('option', {hasText: 'Fictional Laptop'}).count(), 0);
  assert.equal(await form.getByLabel('Depends On').locator('option', {hasText: source}).count(), 0);
  assert.deepEqual(await form.getByLabel('Dependency Type (Optional)').locator('option').allTextContents(), [
    'Select Dependency Type', 'Storage', 'Network Infrastructure', 'DNS Service',
    'DHCP Service', 'Authentication', 'Application Service', 'Other'
  ]);
  assert.equal(await form.getByLabel('Notes (Optional)').getAttribute('placeholder'), 'Enter Notes');
  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => caffootSetTheme(value), theme);
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({width, height: 844});
      const dimensions = await form.evaluate(node => {
        const modal = node.closest('#modal-content');
        const boundary = modal.getBoundingClientRect();
        return {
          pageOverflow: document.documentElement.scrollWidth - innerWidth,
          modalOverflow: modal.scrollWidth - modal.clientWidth,
          controlsFit: [...node.querySelectorAll('select,textarea,footer button')].every(control => {
            const bounds = control.getBoundingClientRect();
            return bounds.width > 0 && bounds.left >= boundary.left - 1 && bounds.right <= boundary.right + 1;
          })
        };
      });
      assert.ok(dimensions.pageOverflow <= 1 && dimensions.modalOverflow <= 1 && dimensions.controlsFit,
        JSON.stringify({theme, width, dimensions}));
    }
  }
  await form.getByLabel('Depends On').selectOption(target);
  await form.getByLabel('Notes (Optional)').fill('Secondary network equipment');
  const [response] = await Promise.all([
    page.waitForResponse(response => response.url() === endpoint && response.request().method() === 'POST'),
    form.getByRole('button', {name: 'Save', exact: true}).click()
  ]).catch(async error => {
    throw new Error(error.message + ': ' + await page.locator('#toast-message').textContent());
  });
  assert.equal(response.status(), 200, await response.text());
  const outgoing = page.locator('[data-dependency-outgoing]');
  await outgoing.getByText(target, {exact: true}).waitFor();
  const saved = (await readDependencies()).find(row => row.sourceDeviceId === source);
  assert(saved);
  assert.equal(saved.dependencyType, null);
  assert.equal(saved.notes, 'Secondary network equipment');
  await openDependencies(target);
  const incoming = page.locator('[data-dependency-incoming]');
  await incoming.getByText(source, {exact: true}).waitFor();
  assert.equal(await incoming.getByText('Secondary network equipment', {exact: true}).count(), 1);
  assert.equal(await incoming.getByRole('button', {name: 'Edit', exact: true}).count(), 0);
  await openDependencies(source);
  const deny = route => route.fulfill({status:403, body:'{}', contentType:'application/json'});
  await page.route(endpoint,deny);
  await page.locator('#device-details-tab-overview').click();
  await page.getByRole('tab',{name:'Dependencies',exact:true}).click();
  await page.locator('#device-details-panel-dependencies [role="status"]').getByText('Unable to load dependencies.').waitFor();
  assert.equal(await outgoing.getByText(target,{exact:true}).count(),0);
  assert.equal(await page.getByRole('button',{name:'Add Dependency',exact:true}).isVisible(),false);
  await page.unroute(endpoint,deny);
  await openDependencies(source);
  await outgoing.getByRole('button', {name: 'Edit', exact: true}).click();

  await form.getByLabel('Dependency Type (Optional)').selectOption('Storage');
  await form.getByRole('button', {name: 'Save', exact: true}).click();
  await outgoing.getByText('Storage · Secondary network equipment', {exact: true}).waitFor();
  assert.equal((await readDependencies()).find(row => row.id === saved.id).dependencyType, 'Storage');
  await outgoing.getByRole('button', {name: 'Remove', exact: true}).click();
  await page.getByRole('button', {name: 'Remove Dependency', exact: true}).click();
  await outgoing.getByText('No dependencies recorded.', {exact: true}).waitFor();
  assert.equal((await readDependencies()).some(row => row.id === saved.id), false);
}

module.exports = {checkInfrastructureDependencies};
if (require.main === module) run(checkInfrastructureDependencies).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
