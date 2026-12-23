# Source-to-destination architecture and port map

**Source reference:** https://github.com/PompNetMohammadOfficial/Z-E-U-S  
**Destination product:** https://github.com/PompNetMohammadOfficial/-MASTER-YOUSEF-WOLF

All implementation changes belong in the destination repository. The source repository is used only to inspect the original architecture, D1 schema, Worker routes, and compatible capabilities.

## Actual architecture

The two repositories do not have identical layouts:

- The source's primary application Worker is `Source.js`. It uses Cloudflare Workers and D1 and is the reference for the D1 application runtime.
- The destination's self-hosted WOLF runtime is `wolf-self-hosted-worker.js` → `wolf-branded-worker.js` → `vendor/wolf-core/worker.js`. It uses the destination's WOLF branding layer and a dedicated D1 binding.
- The destination also retains `panel-silence-worker.js` and the root `wrangler.toml` as a separate legacy KV/LiveCounter deployment. They are not the source repository's Worker and must not be confused with the self-hosted D1 runtime.
- `wrangler.wolf-staging.toml` is the isolated D1 staging configuration. The production workflow generates `wrangler.self-hosted.deploy.toml` from it using the selected Cloudflare account and D1 database IDs.
- The self-hosted D1 configuration currently does not bind a Durable Object class. The legacy `LiveCounter` binding belongs to the separate KV Worker; it does not automatically provide Durable Object functionality to the D1 Worker.

## File mapping

| Source/reference | Destination | Decision |
|---|---|---|
| `Source.js` | `vendor/wolf-core/worker.js` | Reviewed D1 Worker core snapshot. Compatible D1 schema initialization logic is ported selectively; destination-specific WOLF behavior and tests are retained. The committed core is pinned by Git blob SHA. |
| Source D1 schema and runtime behavior | `migrations/wolf/` and `scripts/test-wolf-staging.js` | Reconciled with the destination D1 schema and local runtime tests. Migrations are additive; migration 0003 removes only the exact published default admin hash. |
| Source Worker validation workflow | `.github/workflows/validate-worker.yml` | Destination CI validates the pinned core, local D1 runtime, and deployment configuration. It is not a production deployment. |
| Source README and feature descriptions | `README.md` and `docs/ZEUS-CAPABILITY-MIGRATION.md` | Rewritten as WOLF documentation with explicit implemented, pending, and unverified states. |

## Data and deployment safety

- No source D1 database or legacy KV user records are automatically copied into the destination D1 database. Data migration must be designed and tested separately before any production cutover.
- The self-hosted workflow creates or reuses only the destination account's dedicated `master-yousef-wolf` D1 database. It does not import data from the source project.
- Migration 0003 deletes only the known published default admin hash. A custom admin password already stored in D1 is preserved. A fresh database returns to first-run setup, where the owner chooses a private password.
- The destination's legacy KV/LiveCounter Worker remains separate. Do not point the D1 Worker at its KV namespace or assume the two data stores are interchangeable.
- Cloudflare tokens and other secrets must remain in GitHub Environment secrets or Cloudflare secrets. Never commit them or paste them into source files.

## Verified and still pending

- GitHub Actions run 51435269231 passed the pinned-core check, JavaScript syntax check, Wrangler dry-runs, local D1 migrations, first-run admin setup, API lock, user lifecycle, subscription/feed output, and deployment-config safety checks.
- No production Cloudflare deployment was performed by that validation run.
- Live login, real traffic accounting, QR import, actual V2RayNG connectivity, Durable Object-backed sessions, and a production data migration remain separate acceptance tasks.
