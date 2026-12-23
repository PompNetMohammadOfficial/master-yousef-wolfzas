#!/usr/bin/env node
'use strict';

// Helper for .github/workflows/deploy-wolf-self-hosted.yml.
// It calls the Cloudflare API, hides the token, and prints the real API
// error message so a failed step shows the exact cause in GitHub Actions.

const API = 'https://api.cloudflare.com/client/v4';
const TOKEN = process.env.CLOUDFLARE_API_TOKEN || '';
const OLD_WRONG_ACCOUNT_ID = '90b167a62cd32cbadc577515649e328d';

function hintFor(status) {
  if (status === 400) return 'The request was rejected. Error 6003 means the token value is malformed. Check that the CLOUDFLARE_API_TOKEN secret contains only the token.';
  if (status === 401) return 'The API token is active but is not valid for this Cloudflare account. The token was created for a different Cloudflare account than cloudflare_account_id. Create the token inside the selected account or run the workflow with the account that owns the token.';
  if (status === 403) return 'The API token is valid but lacks a required permission. It needs Account / D1 / Read, Account / D1 / Edit and Account / Workers Scripts / Edit on this account.';
  if (status === 404) return 'The account ID was not found for this token. Check the cloudflare_account_id input and the token account scope.';
  if (status === 429) return 'Cloudflare rate limited this request. Wait and run the workflow again.';
  return 'Cloudflare rejected the request. Read the API message above.';
}

function fail(message) {
  process.stderr.write('::error::' + message + '\n');
  process.exit(1);
}

function showApiError(label, status, payload) {
  const messages = Array.isArray(payload && payload.errors)
    ? payload.errors.map((e) => `${e.code ?? '?'}: ${e.message ?? 'unknown error'}`)
    : [];
  process.stderr.write(`::error::${label} failed with HTTP ${status}.\n`);
  for (const line of messages) process.stderr.write('Cloudflare API message: ' + line + '\n');
  if (messages.length === 0) {
    process.stderr.write('Cloudflare API returned no error message.\n');
  }
  process.stderr.write('Cause: ' + hintFor(status) + '\n');
}

async function call(method, path, body) {
  let response;
  try {
    response = await fetch(API + path, {
      method,
      headers: Object.assign(
        { Authorization: 'Bearer ' + TOKEN },
        body === undefined ? {} : { 'Content-Type': 'application/json' }
      ),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(30000)
    });
  } catch (error) {
    fail('Cannot reach the Cloudflare API: ' + error.message);
  }
  let payload = null;
  try { payload = await response.json(); } catch { payload = null; }
  return { status: response.status, payload };
}

function isOk(status, payload) {
  return status >= 200 && status < 300 && Boolean(payload) && payload.success === true;
}

async function requireSuccess(label, method, path, body) {
  const { status, payload } = await call(method, path, body);
  if (!isOk(status, payload)) {
    showApiError(label, status, payload);
    process.exit(1);
  }
  return payload;
}

function checkAccountId(accountId) {
  if (!/^[a-fA-F0-9]{32}$/.test(accountId || '')) {
    fail('cloudflare_account_id must be exactly 32 hexadecimal characters.');
  }
  if (accountId.toLowerCase() === OLD_WRONG_ACCOUNT_ID) {
    fail('cloudflare_account_id is the old wrong account ID. Use the correct destination account ID.');
  }
}

async function verifyAccountAccess(accountId) {
  const d1 = await call('GET', `/accounts/${accountId}/d1/database?per_page=1`);
  if (!isOk(d1.status, d1.payload)) {
    return { ok: false, label: 'D1 access check', causedBy: null, status: d1.status, payload: d1.payload };
  }
  if (!Array.isArray(d1.payload.result)) {
    return { ok: false, label: 'D1 access check', status: d1.status, payload: { errors: [{ code: 0, message: 'D1 list did not return an array.' }] } };
  }
  const scripts = await call('GET', `/accounts/${accountId}/workers/scripts?per_page=1`);
  if (!isOk(scripts.status, scripts.payload)) {
    return { ok: false, label: 'Workers Scripts access check', status: scripts.status, payload: scripts.payload };
  }
  return { ok: true };
}

async function listAccessibleAccounts() {
  const accounts = await call('GET', '/accounts?per_page=50');
  if (!isOk(accounts.status, accounts.payload) || !Array.isArray(accounts.payload.result)) {
    return [];
  }
  return accounts.payload.result.filter((account) => account && /^[a-fA-F0-9]{32}$/.test(String(account.id || '')));
}

function printAccounts(label, list) {
  process.stderr.write(label + '\n');
  for (const account of list) {
    process.stderr.write(`- ${account.name || 'unnamed'}: ${account.id}\n`);
  }
}

async function reportAccountFailure(requested, result) {
  showApiError(result.label, result.status, result.payload);
  if (result.status === 401 || result.status === 403) {
    const list = await listAccessibleAccounts();
    if (list.length > 0) {
      printAccounts('Accounts available to this token:', list);
      const requestedLower = requested.toLowerCase();
      if (!list.some((account) => String(account.id).toLowerCase() === requestedLower)) {
        process.stderr.write('The requested account ID is not in that list. Create the token inside that Cloudflare account, or run the workflow with one of the listed account IDs.\n');
      }
    } else {
      process.stderr.write('Cloudflare did not return an account list for this token. Create the CLOUDFLARE_API_TOKEN inside the selected Cloudflare account with Account / D1 / Read, Account / D1 / Edit and Account / Workers Scripts / Edit permissions, then update the production environment secret.\n');
    }
  }
  process.exit(1);
}

async function main() {
  const [command, arg1, arg2] = process.argv.slice(2);
  if (!TOKEN) fail('CLOUDFLARE_API_TOKEN secret is missing or empty in the production environment.');

  if (command === 'verify-token') {
    const payload = await requireSuccess('Token verification', 'GET', '/user/tokens/verify');
    const status = payload.result?.status;
    if (status !== 'active') fail('Cloudflare API token status is "' + status + '", not "active".');
    console.log('Cloudflare API token is active; token value is hidden.');
    return;
  }

  if (command === 'check-access') {
    checkAccountId(arg1);
    const result = await verifyAccountAccess(arg1);
    if (!result.ok) await reportAccountFailure(arg1, result);
    console.log('Account ID accepted and D1 Read/Edit and Workers Scripts Edit access confirmed; credentials are hidden.');
    return;
  }

  if (command === 'resolve-account') {
    // Never redirect a deployment to another account. The requested destination
    // must itself pass both D1 and Workers Scripts access checks.
    checkAccountId(arg1);
    const requested = arg1;
    const result = await verifyAccountAccess(requested);
    if (!result.ok) await reportAccountFailure(requested, result);
    process.stdout.write(requested);
    console.log('Requested destination account accepted; D1 and Workers Scripts access confirmed; credentials are hidden.');
    return;
  }

  if (command === 'd1-find') {
    const accountId = arg1;
    const name = arg2;
    checkAccountId(accountId);
    const payload = await requireSuccess('List D1 databases', 'GET', `/accounts/${accountId}/d1/database?per_page=100`);
    const matches = (payload.result || []).filter((item) => item && item.name === name);
    if (matches.length > 1) {
      fail('More than one D1 database is named "' + name + '". Keep one dedicated database and run again.');
    }
    if (matches.length === 1) {
      if (!matches[0].uuid) fail('Cloudflare listed the D1 database without a uuid.');
      process.stdout.write(matches[0].uuid);
    }
    return;
  }

  if (command === 'd1-create') {
    const accountId = arg1;
    const name = arg2;
    checkAccountId(accountId);
    const payload = await requireSuccess('Create D1 database', 'POST', `/accounts/${accountId}/d1/database`, { name });
    if (!payload.result?.uuid) fail('Cloudflare created the D1 database but returned no uuid.');
    process.stdout.write(payload.result.uuid);
    return;
  }

  if (command === 'subdomain') {
    const accountId = arg1;
    checkAccountId(accountId);
    const payload = await requireSuccess('Read Workers subdomain', 'GET', `/accounts/${accountId}/workers/subdomain`);
    if (!payload.result?.subdomain) fail('Cloudflare returned no Workers subdomain for this account.');
    process.stdout.write(payload.result.subdomain);
    return;
  }

  fail('Unknown command: ' + (command || '(none)'));
}

main().catch((error) => fail('Unexpected helper error: ' + (error && error.message ? error.message : String(error))));
