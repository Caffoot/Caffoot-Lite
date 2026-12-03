// Follow first setup and sign-in through the public forms, including safe cancellation.
const assert = require('node:assert/strict');
const {run, mfaCode} = require('../fixtures/browser-session.cjs');

async function checkAuthentication({page, address, python, tmp}) {
  const database = require('node:path').join(tmp, 'inventory.sqlite3');
  await page.goto(address + '/setup');
  await page.locator('#get-started').click();
  assert.ok(await page.locator('#username').evaluate(input => input === document.activeElement));
  await page.locator('#username').fill('owner');
  await page.locator('#password').fill('Fictional setup password!');
  await page.locator('[data-reveal="password"]').click();
  assert.equal(await page.locator('#password').getAttribute('type'), 'text');
  await page.locator('#confirm-password').fill('Mismatch');
  await page.locator('#submit').click();
  assert.match(await page.locator('#message').innerText(), /passwords do not match/);
  await page.locator('#confirm-password').fill('Fictional setup password!');
  await page.locator('#submit').click();
  await page.locator('#enrolment details.key > summary').click();
  await page.locator('#secret').filter({hasText: /[A-Z2-7]{32}/}).waitFor();
  const secret = await page.locator('#secret').innerText();
  assert.ok(await page.getByRole('img', {name: 'Authenticator setup QR code', exact: true}).isVisible());
  await page.locator('#code').fill(mfaCode(secret));
  await page.locator('#submit').click();
  await page.locator('#setup-complete').waitFor();
  assert.equal(await page.locator('#secret').innerText(), '');
  await page.locator('#setup-continue-sign-in').click();
  await page.locator('#password').fill('Fictional setup password!');
  await page.locator('#submit').click();
  await page.locator('#code-field').waitFor();
  assert.equal(await page.locator('#password').inputValue(), '');
  assert.ok(await page.locator('#code').evaluate(input => input === document.activeElement));
  // Leaving the second sign-in step clears both the pending password and code.
  await page.locator('#back-to-login').click();
  assert.equal(await page.locator('#password').inputValue(), '');
  await page.locator('#password').fill('wrong password');
  await page.locator('#submit').click();
  await page.waitForFunction(() => document.getElementById('message').textContent.includes('Unable to sign in'));
  assert.ok(await page.locator('#password').evaluate(input => input === document.activeElement));
  await page.locator('#password').fill('Fictional setup password!');
  await page.locator('#submit').click();
  await page.locator('#code-field').waitFor();
  await page.locator('#code').fill(mfaCode(secret));
  await page.waitForURL('**/inventory');
  await page.locator('#app[aria-busy="false"]').waitFor();
  // Revoke the disposable session and let the signed-in application handle expiry.
  python(`import sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("DELETE FROM account_sessions")
`, [database]);
  await page.evaluate(() => { void fetch('/api/inventory/state', {cache: 'no-store'}).catch(() => {}); });
  await page.waitForFunction(() => document.getElementById('message').textContent.includes('Your Session Has Ended'));
  assert.equal(new URL(page.url()).pathname, '/setup');
  assert.equal(new URL(page.url()).hash, '');
  await page.locator('#password-recovery > summary').click();
  await page.locator('#recovery-request-form [name="username"]').fill('unknown-person');
  await page.locator('#recovery-request-form button[type="submit"]').click();
  await page.locator('#recovery-confirm-form').waitFor();
  assert.match(await page.locator('#recovery-message').innerText(), /If recovery is available/);
  await page.locator('#recovery-back').click();
  assert.ok(await page.locator('#recovery-confirm-form').isHidden());
  assert.equal(await page.locator('#recovery-confirm-form [name="token"]').inputValue(), '');
  // A temporary password must be changed before the first session; wider access then requires MFA.
  python(`import sqlite3, sys
from backend.accounts import hash_password
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("INSERT INTO accounts(id,username,password_hash,must_change_password) VALUES(2,?,?,1)", ('staff', hash_password('Fictional temporary password')))
`, [database]);
  await page.locator('#username').fill('staff');
  await page.locator('#password').fill('Fictional temporary password');
  await page.locator('#submit').click();
  await page.locator('#change-password-fields').waitFor();
  assert.equal(await page.locator('#password').inputValue(), '');
  await page.locator('#new-password').fill('Fictional replacement password');
  await page.locator('#confirm-new-password').fill('Mismatch');
  await page.locator('#submit').click();
  assert.match(await page.locator('#message').innerText(), /passwords do not match/);
  await page.locator('#confirm-new-password').fill('Fictional replacement password');
  await page.locator('#submit').click();
  await page.waitForFunction(() => document.getElementById('message').textContent.includes('Password changed successfully'));
  assert.equal(await page.locator('#new-password').inputValue(), '');
  python(`import sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("UPDATE organisation_features SET enabled=1 WHERE feature='devices'")
    db.execute("INSERT INTO account_permission_overrides VALUES(2,'Devices','read')")
`, [database]);
  await page.locator('#password').fill('Fictional replacement password');
  await page.locator('#submit').click();
  await page.locator('.required-mfa-enrolment').waitFor();
  await page.locator('#enrolment details.key > summary').click();
  await page.locator('#secret').filter({hasText: /[A-Z2-7]{32}/}).waitFor();
  const requiredSecret = await page.locator('#secret').innerText();
  await page.locator('#code').fill(mfaCode(requiredSecret));
  await page.locator('#submit').click();
  await page.waitForFunction(() => document.getElementById('message').textContent.includes('MFA enrolled'));
  assert.equal(await page.locator('#secret').innerText(), '');
  await page.locator('#password').fill('Fictional replacement password');
  await page.locator('#submit').click();
  await page.locator('#code-field').waitFor();
  await page.locator('#code').fill(mfaCode(requiredSecret));
  await page.waitForURL('**/inventory');
}

if (require.main === module) run(checkAuthentication, {fresh: true}).catch(error => {console.error(error); process.exitCode = 1;});
