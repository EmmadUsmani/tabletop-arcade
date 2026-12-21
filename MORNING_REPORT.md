# Status report

Updated 2026-12-21 after turn 1.

## Available now

Open the live arcade at its usual address to see the 3D blackjack table,
cards and chip stacks. The service is running and `GET /healthz` returns
HTTP 200. Rooms and blackjack gameplay are upcoming.

## Verification

Strict type checks, lint, formatting and the production build passed.
Four Vitest tests passed. Four Playwright tests covered readiness, missing
assets, the desktop and narrow layouts, and the fallback without WebGL.
Vite reported a size warning for the lazy-loaded 3D preview chunk.

[Desktop screenshot](docs/screenshots/landing-desktop.png) ·
[Narrow screenshot](docs/screenshots/landing-narrow.png)

## Next

Build the WebSocket transport with shared message schemas, request IDs,
heartbeat and reconnect backoff. There are no owner blockers.
