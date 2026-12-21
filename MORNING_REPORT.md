# Status report

Updated 2026-12-21 after turn 3.

## Available now

The live arcade shows the 3D blackjack preview and a connection status in
the header. The browser confirms its connection with a heartbeat and
automatically retries with increasing delays if the connection drops.
The service is running, `GET /healthz` returns HTTP 200, and a live
WebSocket smoke test received the expected heartbeat reply.

## Verification

Strict type checks, lint, formatting, 17 Vitest tests and six Playwright
tests passed. Two browser contexts verified that one client reconnects
while the other stays connected. The production build passed with the
existing Vite size warning for the lazy-loaded 3D preview chunk.

[Desktop screenshot](docs/screenshots/landing-desktop.png) ·
[Narrow screenshot](docs/screenshots/landing-narrow.png)

## Next

Build blackjack room creation and joining. Room features also include
discovery, sharing, host handover and reclaiming a seat after disconnect.
No owner input is needed.
