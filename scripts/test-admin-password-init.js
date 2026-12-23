'use strict';

const assert = require('node:assert/strict');
const { initializeAdminPassword } = require('./initialize-wolf-admin-password.js');

const accountId = 'c928add6dbc281ff05f06c9ba7703aef';
const databaseId = '12345678-1234-1234-1234-123456789abc';

function mockD1(initialValue) {
  let value = initialValue;
  const calls = [];
  const fetchImpl = async (_url, options) => {
    const body = JSON.parse(options.body);
    calls.push(body);
    let results = [];
    if (body.sql.startsWith('SELECT')) {
      results = value === null ? [] : [{ value }];
    } else if (body.sql.startsWith('INSERT')) {
      if (value === null) value = body.params[1];
    }
    return { ok: true, status: 200, json: async () => ({ success: true, result: [{ results }] }) };
  };
  return { fetchImpl, calls, get value() { return value; } };
}

(async () => {
  const fresh = mockD1(null);
  const created = await initializeAdminPassword({
    accountId, databaseId, token: 'test-token', password: 'a-private-test-password', fetchImpl: fresh.fetchImpl
  });
  assert.equal(created.initialized, true);
  assert.equal(created.preserved, false);
  assert.match(fresh.value, /^[a-f0-9]{64}$/);
  assert.notEqual(fresh.value, 'a-private-test-password');

  const existingHash = 'a'.repeat(64);
  const existing = mockD1(existingHash);
  const kept = await initializeAdminPassword({
    accountId, databaseId, token: 'test-token', password: 'another-private-password', fetchImpl: existing.fetchImpl
  });
  assert.equal(kept.initialized, false);
  assert.equal(kept.preserved, true);
  assert.equal(existing.value, existingHash);
  assert.equal(existing.calls.length, 1, 'existing password must never trigger an insert');

  await assert.rejects(() => initializeAdminPassword({
    accountId, databaseId, token: 'test-token', password: '', fetchImpl: mockD1(null).fetchImpl
  }), /missing or empty/);

  const noOverwrite = mockD1(existingHash);
  await initializeAdminPassword({
    accountId, databaseId, token: 'test-token', password: 'new-password', fetchImpl: noOverwrite.fetchImpl
  });
  assert.ok(noOverwrite.calls.every((call) => !JSON.stringify(call).includes('new-password')));
  console.log('PASS: fresh admin password initialization, existing-password preservation, empty-secret rejection, and no plaintext in D1 query parameters.');
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
