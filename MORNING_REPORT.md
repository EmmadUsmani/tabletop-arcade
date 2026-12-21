# Status report

Updated 2026-12-21 during turn 13.

## Available now

Open `/debug` from the arcade home and choose **Play blackjack**. One
click starts a private five-hand game with three CPU opponents and a
human seat. Refreshing restores that seat and any bet. The debug game
uses a separate room store, and the public room browser never lists it.
Turn on **All-CPU auto-play** to watch the CPUs play every seat and advance
through all five hands. Turn it off to take back your seat in the same game.

Regular blackjack rooms support 5, 10, 15 or 20 hands, invites by link
and code, and up to six CPUs. The table shows the dealer's cards and your
own cards in 3D. Refreshing keeps your seat and bet.

[Debug game list](docs/screenshots/debug-games.png) ·
[Debug blackjack](docs/screenshots/blackjack-debug.png) ·
[All-CPU auto-play](docs/screenshots/blackjack-debug-autoplay.png) ·
[Solo game standings](docs/screenshots/blackjack-solo.png)

## Verification

Type checking, lint, formatting, the production build, 65 Vitest tests
and 16 Chromium tests passed. Chromium finished a five-hand game on
auto-play and took back control of the same seat mid-game. The existing
Vite bundle-size warning remains. The restarted live service passed
`/healthz` and accepted both auto-play controls through `/debug/ws`.

## Next

Add debug-only scenario presets and a copyable player invite link.
Interactive cards and chips on the home table follow.
