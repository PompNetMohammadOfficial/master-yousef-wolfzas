#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildConfig } = require('./prepare-self-hosted-config.js');

const root = path.resolve(__dirname, '..');
const template = fs.readFileSync(path.join(root, 'wrangler.wolf-staging.toml'), 'utf8');
const production = fs.readFileSync(path.join(root, 'wrangler.toml'), 'utf8');
const workflow = fs.readFileSync(path.join(root, '.github/workflows/deploy-wolf-self-hosted.yml'), 'utf8');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const docs = fs.readFileSync(path.join(root, 'docs/WOLF-SELF-HOSTED-DEPLOYMENT.md'), 'utf8');

const accountId = 'c928add6dbc281ff05f06c9ba7703aef';
const databaseId = '12345678-1234-1234-1234-123456789abc';
const generated = buildConfig(template, accountId, databaseId);

assert.match(generated, /^name = "master-yousef-wolf-selfhosted"$/m);
assert.match(generated, /^main = "wolf-self-hosted-worker.js"$/m);
assert.match(generated, new RegExp('^account_id = "' + accountId + '"$', 'm'));
assert.match(generated, /^database_name = "master-yousef-wolf"$/m);
assert.match(generated, /^WORKER_NAME = "master-yousef-wolf-selfhosted"$/m);
assert.match(generated, new RegExp('^database_id = "' + databaseId + '"$', 'm'));
assert.match(generated, /^binding = "DB"$/m);
assert.match(generated, /^migrations_dir = "migrations\/wolf"$/m);
assert.match(generated, /workers_dev = true/);
assert.match(generated, /^compatibility_date = "2025-09-01"$/m);
assert.doesNotMatch(generated, /nodejs_compat/);
assert.match(template, /^compatibility_date = "2025-09-01"$/m);
assert.doesNotMatch(template, /nodejs_compat/);
assert.match(template, /master-yousef-wolf-staging/);
assert.match(production, /main = "panel-silence-worker.js"/);
assert.match(production, /binding = "KV"/);
assert.match(workflow, /secrets\.CLOUDFLARE_API_TOKEN/);
assert.match(workflow, /secrets\.WOLF_ADMIN_PASSWORD/);
assert.match(workflow, /initialize-wolf-admin-password\.js/);
assert.match(workflow, /Initialize admin password only when unset/);
assert.match(workflow, /environment: production/);
assert.match(workflow, /inputs\.cloudflare_account_id/);
assert.match(workflow, /node scripts\/verify-worker-core\.js/);
assert.match(workflow, /npm run check:wolf-staging/);
assert.match(workflow, /npm run check:self-hosted/);
assert.doesNotMatch(workflow, /default: "[a-fA-F0-9]{32}"/, 'Deploy must require each installer to enter their own Cloudflare Account ID.');
assert.match(workflow, /node scripts\/prepare-self-hosted-config\.js/);
assert.match(packageJson.scripts.dev, /wrangler dev --config wrangler\.wolf-staging\.toml/);
assert.match(packageJson.scripts.deploy, /wrangler deploy --config wrangler\.self-hosted\.deploy\.toml/);
assert.doesNotMatch(packageJson.scripts.deploy, /wrangler deploy(?! --config)/);
assert.match(workflow, /wrangler deploy --config wrangler\.self-hosted\.deploy\.toml/);
assert.match(workflow, /rm -f wrangler\.self-hosted\.deploy\.toml/);
assert.match(workflow, /node scripts\/cf-self-hosted-api\.js verify-token/);
assert.match(workflow, /node scripts\/cf-self-hosted-api\.js resolve-account/);
assert.match(workflow, /d1 migrations apply master-yousef-wolf --remote --force/);
assert.match(workflow, /sqlite_master/);
assert.match(workflow, /\/panel/);
assert.match(workflow, /\/sw\.js/);
assert.match(workflow, /master-yousef-wolf-selfhosted/);
assert.match(workflow, /wolf-self-hosted-theme/);
assert.doesNotMatch(workflow, /\/api\/session/);
assert.match(template, /^account_id = "c928add6dbc281ff05f06c9ba7703aef"$/m);
assert.doesNotMatch(template, /90b167a62cd32cbadc577515649e328d/);
assert.doesNotMatch(production, /90b167a62cd32cbadc577515649e328d/);

// The API helper must reject the old wrong account ID and must never print the token.
const helper = fs.readFileSync(path.join(root, 'scripts/cf-self-hosted-api.js'), 'utf8');
assert.match(helper, /90b167a62cd32cbadc577515649e328d/);
assert.match(helper, /HTTP \$\{status\}/);
assert.match(helper, /Account \/ D1 \/ Read/);
assert.match(helper, /Workers Scripts \/ Edit/);
assert.match(helper, /different Cloudflare account/);
assert.match(helper, /command === 'resolve-account'/);
assert.match(helper, /Never redirect a deployment to another account/);
assert.doesNotMatch(helper, /using that account/);
assert.match(helper, /\/accounts\?per_page=50/);
assert.doesNotMatch(helper, /console\.(log|error)\([^)]*TOKEN/);
assert.match(docs, /does not import.*KV users/i);
assert.match(docs, /Deploy from a fork/i);

assert.throws(() => buildConfig(template, 'bad-account', databaseId), /CLOUDFLARE_ACCOUNT_ID/);
assert.throws(() => buildConfig(template, accountId, 'bad-db'), /D1 database ID/);
assert.throws(
  () => buildConfig(template.replace('compatibility_date = "2025-09-01"', 'compatibility_date = "2024-11-06"'), accountId, databaseId),
  /runtime safety checks/,
  'Old compatibility_date must be rejected to prevent the Cloudflare 1101 runtime error.'
);
assert.throws(
  () => buildConfig(template + '\ncompatibility_flags = ["nodejs_compat"]\n', accountId, databaseId),
  /runtime safety checks/,
  'nodejs_compat must be rejected for the self-hosted WOLF Worker.'
);

const legacyPasswordMigration = fs.readFileSync(path.join(root, 'migrations/wolf/0002_admin_password.sql'), 'utf8');
const publicDefaultHash = legacyPasswordMigration.match(/VALUES \('panel_password', '([a-f0-9]{64})'\)/)?.[1];
assert.ok(publicDefaultHash, 'Legacy migration must expose a detectable hash for the known default so the next migration can remove it.');
const passwordHardeningMigration = fs.readFileSync(path.join(root, 'migrations/wolf/0003_remove_public_admin_default.sql'), 'utf8');
assert.match(passwordHardeningMigration, /DELETE FROM settings\s+WHERE key = 'panel_password'/);
assert.ok(passwordHardeningMigration.includes(publicDefaultHash), 'Hardening migration must remove only the known public default hash.');

assert.doesNotMatch(passwordHardeningMigration, /DELETE FROM settings WHERE key = 'panel_password';/);
const theme = fs.readFileSync(path.join(root, 'branding/wolf-self-hosted-theme.js'), 'utf8');
assert.match(theme, /WOLF_THEME_CSS/);
assert.match(theme, /SECURE ADMIN ACCESS/);
assert.match(theme, /ورود امن مدیر/);
assert.match(theme, /dashboard-content/);
assert.match(theme, /CSS-only enhancements/);
assert.doesNotMatch(theme, /<script|addEventListener|fetch\(/, 'Visual theme must not inject scripts or alter runtime routes.');
const sessionMigration = fs.readFileSync(path.join(root, 'migrations/wolf/0004_admin_sessions.sql'), 'utf8');
assert.match(sessionMigration, /CREATE TABLE IF NOT EXISTS wolf_admin_sessions/);
assert.match(sessionMigration, /token_hash TEXT PRIMARY KEY/);
assert.match(sessionMigration, /password_hash TEXT NOT NULL/);
assert.match(sessionMigration, /expires_at INTEGER NOT NULL/);
const selfHostedEntry = fs.readFileSync(path.join(root, 'wolf-self-hosted-worker.js'), 'utf8');
assert.match(selfHostedEntry, /crypto\.getRandomValues/);
assert.match(selfHostedEntry, /SESSION_TTL_SECONDS = 12 \* 60 \* 60/);
assert.match(selfHostedEntry, /wolf_admin_sessions/);
assert.match(selfHostedEntry, /current_password_hash/);
assert.match(selfHostedEntry, /Max-Age=/);
assert.match(selfHostedEntry, /replaceCookie/);
assert.doesNotMatch(selfHostedEntry, /panel_session=\" \+ row\.password_hash/);
const brandedUiWorker = fs.readFileSync(path.join(root, 'wolf-branded-worker.js'), 'utf8');
assert.match(brandedUiWorker, /const CHANNEL = "https:\/\/t\.me\/vpnstan1"/);
assert.match(brandedUiWorker, /const SUPPORT = "https:\/\/t\.me\/Kmnbvczx0090"/);
assert.match(brandedUiWorker, /PANEL_ZEUS@/);
assert.match(brandedUiWorker, /ساخت رایگان پـنـل/);
assert.match(brandedUiWorker, /donatonion/);
assert.match(brandedUiWorker, /کانال رسمی/);
assert.match(brandedUiWorker, /پشتیبانی/);
assert.ok(brandedUiWorker.includes('.replaceAll("ZEUS | ", "MASTER YOUSEF WOLF | ")'));
assert.ok(brandedUiWorker.includes("Remove old promotional cards"));
assert.ok(brandedUiWorker.includes("کانال رسمی"));
assert.ok(brandedUiWorker.includes("پشتیبانی"));
const brandedWorker = fs.readFileSync(path.join(root, 'wolf-self-hosted-worker.js'), 'utf8');
assert.match(brandedWorker, /WOLF_THEME_CSS/);
assert.match(brandedWorker, /wolf-self-hosted-theme/);
assert.match(brandedWorker, /wolf-branded-worker\.js/);

console.log('PASS: self-hosted config generation, account isolation, D1 binding, deployment workflow, first-run admin password hardening and WOLF theme.');
