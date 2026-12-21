# Status report

Updated 2026-12-21 after turn 6.

## Available now

Players can create blackjack rooms and invite friends by code or link. Hosts
can rename waiting rooms, switch between public and private, choose 5, 10, 15
or 20 hands, and add or remove CPU seats. Humans and CPUs share seven seats.
The roster and public room browser update as the host makes changes.

Refreshing or reconnecting in the same tab reclaims a seat during its
60-second grace period. When the host leaves, the next human becomes host.
Rooms close after the last human leaves and the grace period expires.

[Desktop](docs/screenshots/landing-desktop.png) ·
[Narrow](docs/screenshots/landing-narrow.png) ·
[Blackjack room with host controls](docs/screenshots/blackjack-room.png)

## Verification

Type checks, lint, formatting, 29 Vitest tests and 9 Chromium tests passed.
Playwright verified live settings, CPU seat changes and host handover across
three browser contexts. The production build passed with the existing Vite
size warning for the lazy-loaded 3D preview. The restarted service passed
`/healthz` and a live WebSocket smoke test for the new controls.

The app is live from local `main`. GitHub refused the push because it could
not verify the Git objects. Local Git integrity checks and a separate
fast-forward push with object verification enabled passed.

## Next

Build the shared blackjack rules engine, then wire it into server gameplay.
