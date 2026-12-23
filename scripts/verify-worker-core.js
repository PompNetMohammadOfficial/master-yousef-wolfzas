#!/usr/bin/env node
'use strict';

// Validate the committed Git object, then syntax-check its decoded source.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const relativeFile = 'vendor/wolf-core/worker.js';
const file = path.join(root, relativeFile);
const expectedBlobSha = '532b7b214a612a4d36b3b80e4994ec0fbdd016a9';

// Read the Git object itself so checkout line-ending conversion cannot cause
// a false mismatch between the committed blob and the upstream snapshot.
const raw = execFileSync('git', ['show', 'HEAD:' + relativeFile], {
  encoding: 'buffer',
  maxBuffer: 8 * 1024 * 1024
});
const blobSha = crypto.createHash('sha1')
  .update(Buffer.from('blob ' + raw.length + '\0'))
  .update(raw)
  .digest('hex');

if (blobSha !== expectedBlobSha) {
  throw new Error('Imported worker core Git blob differs from the pinned source snapshot.');
}

const source = fs.readFileSync(file, 'utf8');
if (!source.includes('export default {') || !source.includes('if (!env.DB)')) {
  throw new Error('Worker core entrypoint or required D1 binding was not found.');
}
if (!source.includes('CREATE TABLE IF NOT EXISTS users') ||
    !source.includes('CREATE TABLE IF NOT EXISTS settings')) {
  throw new Error('Worker D1 schema initialization markers are missing.');
}
const schemaStart = source.indexOf('async ensureSchema(db) {');
const schemaEnd = source.indexOf('async getPanelPassword', schemaStart);
const schemaMethod = source.slice(schemaStart, schemaEnd);
if (schemaStart < 0 || schemaEnd < 0 || schemaMethod.includes('catch (e) { }') || !schemaMethod.includes('schemaPromise = null;')) {
  throw new Error('D1 schema initialization must fail closed and allow retry after failure.');
}
if (!source.includes('url.pathname === "/health" || url.pathname === "/healthz"') || !source.includes('SELECT 1 AS ok')) {
  throw new Error('A real D1-backed /health and /healthz endpoint is required.');
}
if (!source.includes('if (!hasPassword)') || !source.includes('ON CONFLICT(key) DO NOTHING')) {
  throw new Error('First-run setup must be one-time and all management APIs must remain locked until setup completes.');
}
execFileSync(process.execPath, ['--input-type=module', '--check'], {
  input: source,
  stdio: ['pipe', 'inherit', 'inherit']
});
process.stdout.write('PASS: Imported worker core matches pinned source; D1 markers and JavaScript syntax are valid.\n');
