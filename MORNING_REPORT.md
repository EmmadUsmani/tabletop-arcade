# Status report

Updated 2026-12-21 after turn 7.

## Available now

Players can create blackjack rooms and invite friends by code or link. Hosts
can rename waiting rooms, change visibility and match length, and add or remove
CPU seats. Humans and CPUs share seven seats. A tab can reclaim its seat for
60 seconds, and host duties pass to the next human when the host leaves.

[Desktop](docs/screenshots/landing-desktop.png) ·
[Narrow](docs/screenshots/landing-narrow.png) ·
[Blackjack room](docs/screenshots/blackjack-room.png)

## Completed this turn

The shared blackjack engine handles a six-deck shoe, totals, dealer stands on
soft 17, 3:2 natural payouts, doubles and up to three splits per seat. Players
can bet with a negative chip balance. The engine ranks players after 5, 10,
15 or 20 rounds and gives tied scores the same place.

## Verification

Type checks, lint, formatting, 56 Vitest tests and 9 Chromium tests passed.
Rules coverage includes a seven-seat, 20-round match. The production build
passed with the existing 3D bundle-size warning. The restarted app passed
`/healthz` and live page, client bundle and WebSocket checks.

## Next

Connect the engine to room gameplay so the host can start a match and players
can bet, take turns and see results and standings.
