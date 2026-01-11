Host-mode smoke test

Purpose
- Run an automated smoke test that starts the backend in `host` mode, uploads a tenant snapshot, creates an order, finalizes it, and verifies results.

Prerequisites
- Node 18+ (global `fetch` and `crypto.randomUUID()` recommended) or install `node-fetch`.
- `ts-node` is used by the runner to start `backend/server.ts`.

Run
- Single-command (spawns server, runs test, tears down):

  npm run smoke:host

- Or run manually:

  # start server in host mode in one shell
  $env:SERVER_MODE='host'
  node --loader ts-node/esm backend/server.ts

  # in another shell run the smoke test
  node tools/smoke_test_host.js

What to expect in the logs
- During server startup you will see diagnostic lines (added for visibility):
  - `[BOOT] SERVER_MODE = host` — confirms process role
  - `[BOOT] sqlite adapter initialized = true` — adapter opened successfully (Host only)
  - `[BOOT] tenant migration summary:` followed by `- <tenantId> : migrated` entries (or `none`)

- During the smoke test the runner/smoke script will print progress:
  - `Upload response:` confirming `/api/sync/upload` succeeded
  - `Snapshot OK:` confirming `/api/sync/download` returned users/products
  - `Create order OK:` confirming `/api/orders/create`
  - `Pending contains order` confirming `/api/orders/pending`
  - `Finalize OK:` confirming `/api/orders/finalize` and points applied
  - `Smoke test completed successfully` on success

Exit codes
- `0` — smoke test success
- non-zero — failure; test runner prints the failing assertion and server logs for diagnosis

Notes and troubleshooting
- The runner uses `SERVER_MODE=host` and will only initialize the SQLite adapter in that mode. If you see `sqlite adapter initialized = false` then the server is not running as host or the native adapter failed to load.
- If Node's `fetch` is missing, run with a Node version that supports it or install `node-fetch` and adjust the scripts accordingly.

Files
- `tools/run_smoke_host.js` — spawns server, waits for readiness, runs smoke script, tears down
- `tools/smoke_test_host.js` — the smoke test sequence

