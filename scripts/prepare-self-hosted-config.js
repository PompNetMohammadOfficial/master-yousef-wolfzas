#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

function buildConfig(source, accountId, databaseId) {
  if (!/^[a-fA-F0-9]{32}$/.test(accountId || '')) {
    throw new Error('CLOUDFLARE_ACCOUNT_ID must be exactly 32 hexadecimal characters.');
  }
  if (!/^[a-f0-9-]{36}$/i.test(databaseId || '')) {
    throw new Error('D1 database ID must be a UUID.');
  }
  const config = source
    .replace(/^name = "master-yousef-wolf-staging"$/m, 'name = "master-yousef-wolf-selfhosted"')
    .replace(/^account_id = ".*"$/m, 'account_id = "' + accountId + '"')
    .replace(/^database_name = "master-yousef-wolf-staging"$/m, 'database_name = "master-yousef-wolf"')
    .replace(/^database_id = "00000000-0000-0000-0000-000000000000"$/m, 'database_id = "' + databaseId + '"')
    .replace(/^WORKER_NAME = "master-yousef-wolf-staging"$/m, 'WORKER_NAME = "master-yousef-wolf-selfhosted"');

  const accountLine = new RegExp('^account_id = "' + accountId + '"$', 'm');
  const databaseLine = new RegExp('^database_id = "' + databaseId + '"$', 'm');
  if (config === source ||
      config.includes('00000000-0000-0000-0000-000000000000') ||
      !/^name = "master-yousef-wolf-selfhosted"$/m.test(config) ||
      !/^main = "wolf-self-hosted-worker.js"$/m.test(config) ||
      !/^compatibility_date = "2025-09-01"$/m.test(config) ||
      /nodejs_compat/.test(config) ||
      !accountLine.test(config) ||
      !/^database_name = "master-yousef-wolf"$/m.test(config) ||
      !databaseLine.test(config) ||
      !/^binding = "DB"$/m.test(config)) {
    throw new Error('Generated Wrangler config failed required WOLF runtime safety checks.');
  }
  return config;
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const source = fs.readFileSync(path.join(root, 'wrangler.wolf-staging.toml'), 'utf8');
  const config = buildConfig(source, process.env.ACCOUNT_ID || '', process.env.D1_ID || '');
  fs.writeFileSync(path.join(root, 'wrangler.self-hosted.deploy.toml'), config, { mode: 0o600 });
  console.log('Generated a temporary account-specific WOLF config; production wrangler.toml was not changed.');
}

module.exports = { buildConfig };
