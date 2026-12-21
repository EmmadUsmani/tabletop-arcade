# Status report

Updated 2026-12-21 after turn 9.

## Available now

Create a blackjack room and share it by link or code. A host can start a
game with one to seven human players and choose 5, 10, 15 or 20 hands.
Players can bet, hit, stand and double. The table shows the dealer's cards
and your own cards in 3D. Both players in the browser test saw the same
dealer cards and final standings. Refreshing keeps your seat and bet.

[Waiting room](docs/screenshots/blackjack-room.png) ·
[Playing on desktop](docs/screenshots/blackjack-playing.png) ·
[Playing on a narrow screen](docs/screenshots/blackjack-playing-narrow.png)

## Verification

Type checks, lint, formatting, 59 Vitest tests and 10 Chromium tests
passed. Playwright played all five hands across two browser contexts and
used a third context to verify public room status. The production build
passed with the existing 3D bundle-size warning. The restarted live app
passed `/healthz`, served the rebuilt client and completed a private
five-hand solo game in a WebSocket smoke test.

## Next

Add CPU betting and turns in ordinary rooms, then verify solo play in
Chromium with zero and several CPUs. Debug rooms and interactive cards
and chips on the home table follow.
