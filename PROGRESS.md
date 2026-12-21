# Progress

Newest last. Each turn adds a dated entry of 15 lines or fewer: what changed,
the commands run and their results, and what's next.

## 2026-12-21 · Turn 1

- Started from a clean `main` with no app scaffold and an inactive live service.
- Added the Bun workspaces, strict TypeScript, Biome, Hono readiness and the React Three Fiber blackjack preview.
- Scoped Biome to code and configuration after its initial format pass changed Markdown. Restored the affected files before proceeding.
- `bun install --frozen-lockfile` and `bun run check` passed. `bun run test` passed 4 unit tests.
- `bun run build` passed. Vite reported a size warning for the lazy-loaded 3D preview chunk.
- `UPDATE_SCREENSHOTS=1 bun run e2e` passed 4 Chromium tests after aligning the capture with the first rendered card face. Inspected the desktop and narrow screenshots.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS http://localhost:8000/healthz` returned `{"status":"ok"}` and `curl -fsS http://localhost:8000/` served the landing page.
- Next is the WebSocket transport with shared schemas, request IDs, heartbeat and reconnect backoff.

## 2026-12-21 · Turn 3

- Started from clean `main` with the live service healthy. Baseline `bun run check`, `bun run test` (4 tests) and `bun run e2e` (4 tests) passed.
- Added `/ws` with shared Zod schemas, correlated replies, heartbeat timeouts and capped exponential reconnect. The landing page shows connection status.
- `bun install --frozen-lockfile` passed. `bun run check` initially found a Playwright callback type error and passed after correction. `bun run test` passed 17 tests.
- `UPDATE_SCREENSHOTS=1 bun run e2e` ran `bun run build` and passed 6 Chromium tests, including reconnection across two browser contexts. Reviewed refreshed desktop and narrow screenshots. The existing 3D chunk-size warning remains.
- `systemctl --user restart tabletop-arcade.service` succeeded. `curl -fsS` confirmed HTTP 200 for live `/healthz` and `/`. A Node WebSocket smoke test received the expected heartbeat acknowledgement.
- Next is blackjack room creation and joining. Rejoining a seat with a token belongs to the rooms task.
