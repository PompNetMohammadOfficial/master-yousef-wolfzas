#!/usr/bin/env node
'use strict';

const { createHash } = require('node:crypto');

const API = 'https://api.cloudflare.com/client/v4';

function fail(message) {
  process.stderr.write('::error::' + message + '\n');
  process.exitCode = 1;
}

async function initializeAdminPassword({ accountId, databaseId, token, password, fetchImpl = fetch }) {
  if (!password || !String(password).trim()) throw new Error('WOLF_ADMIN_PASSWORD secret is missing or empty.');
  if (!/^[a-fA-F0-9]{32}$/.test(accountId || '')) throw new Error('A valid Cloudflare account ID is required.');
  if (!/^[a-fA-F0-9-]{36}$/.test(databaseId || '')) throw new Error('A valid WOLF D1 database ID is required.');
  if (!token) throw new Error('CLOUDFLARE_API_TOKEN secret is missing or empty.');

  const endpoint = API + '/accounts/' + accountId + '/d1/database/' + databaseId + '/query';
  const query = async (sql, params) => {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ sql, params }),
      signal: AbortSignal.timeout(30000)
    });
    let payload;
    try { payload = await response.json(); } catch { throw new Error('Cloudflare D1 returned an unreadable response.'); }
    if (!response.ok || payload?.success !== true) {
      const messages = Array.isArray(payload?.errors) ? payload.errors.map((e) => String(e.message || 'D1 request failed')).join('; ') : 'D1 request failed.';
      throw new Error('Cloudflare D1 password initialization failed (HTTP ' + response.status + '): ' + messages);
    }
    return payload.result?.[0]?.results || [];
  };

  const current = await query(
    'SELECT value FROM settings WHERE key = ? LIMIT 1',
    ['panel_password']
  );
  if (current.length && typeof current[0].value === 'string' && current[0].value.length > 0) {
    return { initialized: false, preserved: true };
  }

  const passwordHash = createHash('sha256').update(String(password), 'utf8').digest('hex');
  await query(
    'INSERT INTO settings (key, value) SELECT ?, ? WHERE NOT EXISTS (SELECT 1 FROM settings WHERE key = ?)',
    ['panel_password', passwordHash, 'panel_password']
  );

  const verify = await query(
    'SELECT value FROM settings WHERE key = ? LIMIT 1',
    ['panel_password']
  );
  if (!verify.length || verify[0].value !== passwordHash) {
    throw new Error('Admin password initialization could not be verified. Existing database values were not overwritten.');
  }
  return { initialized: true, preserved: false };
}

if (require.main === module) {
  initializeAdminPassword({
    accountId: process.env.ACCOUNT_ID,
    databaseId: process.env.D1_ID,
    token: process.env.CLOUDFLARE_API_TOKEN,
    password: process.env.WOLF_ADMIN_PASSWORD
  }).then((result) => {
    console.log(result.initialized
      ? 'WOLF admin password initialized from the protected GitHub environment secret.'
      : 'Existing WOLF admin password preserved; no password or session data was changed.');
  }).catch((error) => {
    fail(error.message);
    process.exitCode = 1;
  });
}

module.exports = { initializeAdminPassword };
