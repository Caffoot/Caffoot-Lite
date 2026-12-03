// Settings has its own controls and does not import another section's test implementation.
const assert = require('node:assert/strict');
const {run, state} = require('../fixtures/browser-session.cjs');

async function checkNativeSettings({page}) {
  await page.evaluate(() => switchTab('settings'));
  await page.locator('[data-action="select-settings-tab"][data-tab="email"]').click();
  const form = page.locator('#smtp-settings-form');
  await form.locator('[name="security"]:enabled').waitFor();
  await form.locator('[name="security"]').selectOption('none');
  assert.ok(await page.locator('#smtp-insecure-warning').isVisible());
  await form.locator('[name="security"]').selectOption('starttls');
  assert.ok(await page.locator('#smtp-insecure-warning').isHidden());
  await form.locator('[name="authenticate"]').uncheck();
  assert.ok(await form.locator('[name="password"]').isDisabled());
  await form.locator('[name="authenticate"]').check();
  assert.ok(await form.locator('[name="password"]').isEnabled());
}

async function checkSettings(session) {
  const {page} = session;
  await checkNativeSettings(session);
  const before = await state(page);
  await page.locator('[data-action="select-settings-tab"][data-tab="features"]').click();
  const devices = page.locator('[data-optional-feature="devices"]');
  await devices.waitFor();
  page.once('dialog', dialog => dialog.dismiss());
  await devices.uncheck();
  assert.ok(await devices.isChecked());
  assert.deepEqual(await state(page), before);
  // A rejected feature save restores the saved switch value and explains the failure.
  await page.route('**/api/settings/features', async route => {
    if (route.request().method() === 'POST') await route.fulfill({status: 503, json: {error: 'Fictional storage failure'}});
    else await route.continue();
  });
  page.once('dialog', dialog => dialog.accept());
  await devices.uncheck();
  await page.waitForFunction(() => document.querySelector('[data-optional-feature="devices"]')?.checked);
  assert.deepEqual(await state(page), before);
  await page.unroute('**/api/settings/features');
  await page.locator('[data-action="select-settings-tab"][data-tab="email-templates"]').click();
  await page.locator('#email-subject').waitFor();
  assert.ok(await page.locator('#preview-email').isVisible());
  // Date fields keep ISO values for saving while displaying British calendar dates.
  const conversions = await page.evaluate(() => [
    caffootUkDates.toIso('29/02/2024'), caffootUkDates.toIso('29/02/2025'),
    caffootUkDates.toUk('2026-12-03')]);
  assert.deepEqual(conversions, ['2024-02-29', '', '03/12/2026']);
  for (const theme of ['light', 'dark', 'system']) {
    await page.evaluate(theme => caffootSetTheme(theme), theme);
    assert.equal(await page.evaluate(() => localStorage.getItem('caffoot_theme_preference')), theme);
  }
  await page.emulateMedia({colorScheme: 'dark'});
  assert.ok(await page.locator('html').evaluate(root => root.classList.contains('dark')));
  await page.emulateMedia({colorScheme: 'light'});
  assert.ok(!await page.locator('html').evaluate(root => root.classList.contains('dark')));
}

module.exports.runNative = () => run(checkNativeSettings);
if (require.main === module) run(checkSettings).catch(error => {console.error(error); process.exitCode = 1;});
