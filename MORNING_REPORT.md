# Status report

Updated 2026-12-21 during turn 12.

## Available now

Open `/debug` from the arcade home and choose **Play blackjack**. One
click starts a private five-hand game with three CPU opponents and a
human seat. Refreshing restores that seat and any bet. The debug game
uses a separate room store, and the public room browser never lists it.

Regular blackjack rooms support 5, 10, 15 or 20 hands, invites by link
and code, and up to six CPUs. The table shows the dealer's cards and your
own cards in 3D. Refreshing keeps your seat and bet.

[Debug game list](docs/screenshots/debug-games.png) ·
[Debug blackjack](docs/screenshots/blackjack-debug.png) ·
[Solo game standings](docs/screenshots/blackjack-solo.png)

## Verification

Type checking, lint, formatting, the production build, 64 Vitest tests
and 15 Chromium tests passed. Chromium completed a debug hand against
three CPUs, restored a bet after refresh and verified that debug and
regular seats restore independently. The existing Vite bundle-size
warning remains. The restarted live service passed `/healthz`, served
`/debug` and opened a private debug game through its WebSocket endpoint.

## Next

Add debug-only scenario presets, all-CPU auto-play and a copyable player
invite link. Interactive cards and chips on the home table follow.
