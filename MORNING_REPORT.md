# Status report

Updated 2026-12-21 after turn 5.

## Available now

Players can choose a nickname and create public or private blackjack rooms
with 5, 10, 15 or 20 hands. Public rooms update as players join. Every room
has a shareable code and link. The shared roster shows the host and seats
held for reconnecting players.

Refreshing or reconnecting in the same tab reclaims the seat during its
60-second grace period. When the host leaves, the next remaining seat
becomes host. Empty rooms close after the grace period.

[Desktop](docs/screenshots/landing-desktop.png) ·
[Narrow](docs/screenshots/landing-narrow.png) ·
[Blackjack room](docs/screenshots/blackjack-room.png)

## Verification

Type checks, lint, formatting, 25 Vitest tests and 8 Chromium tests passed.
Playwright covered code and link invites, public listings, host handover,
refresh and reconnect across separate browser contexts. The production
build passed with the existing Vite size warning for the lazy-loaded 3D
preview. The restarted live service returned HTTP 200 for `/healthz` and
answered WebSocket heartbeat and room-list requests.

## Next

Add editable room settings and CPU seats for hosts, then build blackjack
rules and gameplay. No owner input is needed.
