# Self-hosted WOLF deployment

This workflow deploys a separate MASTER YOUSEF WOLF Worker into the Cloudflare account configured by the repository owner. It does not use the maintainer's account ID, KV namespace, Durable Object namespace, or production Worker.

## Required GitHub configuration

In GitHub, open **Settings → Environments → production** (create the environment if it does not exist). You can also use a repository-level Actions secret.

- Add secret `CLOUDFLARE_API_TOKEN`.
- Add secret `WOLF_ADMIN_PASSWORD` with the private admin password you choose. Never put this value in source code or chat.
- When starting the workflow, enter the 32-character Cloudflare Account ID in the `cloudflare_account_id` input.

The workflow explicitly uses the `production` environment so an existing environment-scoped Cloudflare token can be used. The entered account ID must belong to the same account as that token; it is not a secret.

The token must be scoped to the selected account and have:
- Account / D1 / Read
- Account / D1 / Edit
- Account / Workers Scripts / Edit

The workflow checks the token with `/user/tokens/verify`, then checks D1 access and Workers Scripts access on the entered account before it creates or changes any resource. If a check fails, the log shows the HTTP status, the Cloudflare API message and the missing permission. The token value is never printed. The old wrong account ID `90b167a62cd32cbadc577515649e328d` is rejected.

Do not paste tokens into source code, issues, pull requests, or chat. Use a token created for this account only.

## Run

Direct workflow link: https://github.com/PompNetMohammadOfficial/-MASTER-YOUSEF-WOLF/actions/workflows/deploy-wolf-self-hosted.yml

1. Open **Actions → Deploy MASTER YOUSEF WOLF to your own Cloudflare account**.
2. Select the repository's default branch (`main`).
3. Set `confirm_deploy` to `yes`. The `cloudflare_account_id` input is prefilled with the destination account `c928add6dbc281ff05f06c9ba7703aef`; replace it only when you deploy to a different account.
4. Run the workflow and read the summary/log for the generated `workers.dev` URL (expected: `https://master-yousef-wolf-selfhosted.masteryousef125.workers.dev`).

The preflight checks the token with `/user/tokens/verify`, then checks D1 and Workers Scripts access on the exact requested destination account. It never redirects deployment to another account. If the account is rejected with `HTTP 401` or `10000: Authentication error`, the workflow stops and lists accounts the token can access (when Cloudflare allows that lookup). Create `CLOUDFLARE_API_TOKEN` inside the requested destination account with the permissions above and update the secret in the `production` environment. The workflow never prints the token value.

Before any Cloudflare API call, the workflow runs `scripts/verify-worker-core.js`, the local D1 runtime test (`npm run check:wolf-staging`) and the installer safety test (`npm run check:self-hosted`). The generated deployment config must keep `compatibility_date = "2025-09-01"` and must not contain `nodejs_compat`; otherwise the workflow stops before uploading a Worker that could fail with Error 1101.

## Deploy from a fork (any Cloudflare account)

1. Fork this repository into your own GitHub account.
2. In your fork open **Settings → Environments → production** and add `CLOUDFLARE_API_TOKEN` created inside your Cloudflare account with Account / D1 / Read, Account / D1 / Edit and Account / Workers Scripts / Edit.
3. Open **Actions → Deploy MASTER YOUSEF WOLF to your own Cloudflare account**, pick `main`, set `confirm_deploy` to `yes`, and replace `cloudflare_account_id` with your own 32-character account ID.
4. The workflow creates or reuses your own D1 database `master-yousef-wolf`, applies the WOLF migrations, deploys the separate Worker `master-yousef-wolf-selfhosted` in your account, and checks the live root, `/panel`, manifest, icon and service worker. It does not touch the owner account or any existing production Worker, KV namespace and Durable Object.

The workflow creates or reuses a D1 database named `master-yousef-wolf` in the selected account, applies `migrations/wolf` and confirms that the `users` and `settings` tables exist, creates a temporary account-specific Wrangler config, deploys the independent Worker named `master-yousef-wolf-selfhosted` from `wolf-self-hosted-worker.js`, and checks the live root (including the WOLF theme style block), `/panel`, manifest, icon and service worker. If more than one D1 database has the name `master-yousef-wolf`, the workflow stops instead of guessing.

## Admin password and browser sessions

The historical migration `0002_admin_password.sql` contains a previously published default hash for compatibility. Migration `0003_remove_public_admin_default.sql` removes only that exact known hash and preserves any custom admin password already stored in D1. On a fresh database, the workflow initializes `settings.panel_password` from the protected `WOLF_ADMIN_PASSWORD` secret after migrations and before Worker deployment. It hashes the value with SHA-256, uses parameterized D1 queries, and never prints or stores the plaintext. If a password already exists, it is preserved without modification; existing sessions remain valid because the password hash does not change. An empty/missing secret stops the workflow before deployment.

Migration `0004_admin_sessions.sql` creates the D1-backed `wolf_admin_sessions` registry. The self-hosted entry adapter issues a cryptographically random 256-bit browser token, stores only its SHA-256 digest, enforces a 12-hour expiry, and checks that the session still matches the current admin-password hash. The legacy core’s password-hash cookie is translated only inside the Worker request boundary; the password hash is not sent to the browser. Logout revokes the current session, and changing/resetting the admin password invalidates old sessions. The login page and dashboard use the MASTER YOUSEF WOLF dark-gold theme from `branding/wolf-self-hosted-theme.js`, injected by `wolf-self-hosted-worker.js`.

## Runtime compatibility

`wrangler.wolf-staging.toml` and the generated deployment config use `compatibility_date = "2025-09-01"` and do not set `compatibility_flags = ["nodejs_compat"]`. The older `2024-11-06` date caused Error 1101 at isolate startup in production. `scripts/prepare-self-hosted-config.js` and `scripts/test-self-hosted-installer.js` reject the old date or `nodejs_compat` so the broken configuration cannot be deployed again.

## Important boundaries

- The Worker name is `master-yousef-wolf-selfhosted`, not `master-yousef-wolf`, so it never replaces an existing production Worker or its Durable Objects (`LiveCounter`).
- This workflow uses the independent WOLF runtime and its D1 schema. It does not import the older production panel's KV users or Durable Object state.
- It does not change `wrangler.toml`, the existing production Worker, or the existing production KV namespace.
- The deployment check verifies public page availability and visible identity only. It does **not** certify administrator login, signup, subscriptions, QR generation, traffic accounting, or V2RayNG connectivity. Those need separate live tests.
- The GitHub secret must be configured by each repository owner. No maintainer credential is shared.
- Re-running the workflow reuses the named D1 database; it does not delete it.
- A custom domain, Telegram bot, and optional session Durable Object are not configured by this initial installer.
