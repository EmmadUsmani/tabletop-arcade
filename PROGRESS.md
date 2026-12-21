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
