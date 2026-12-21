# Status report

Updated 2026-12-21 after turn 13.

## Available now

Open `/debug` from the arcade home and choose **Play blackjack**. One
click starts a private five-hand game with three CPU opponents and a
human seat. Refreshing restores that seat and any bet. The debug game
uses a separate room store, and the public room browser never lists it.
Turn on **All-CPU auto-play** to watch the CPUs play every seat and advance
through all five hands. Turn it off to take back your seat in the same game.
In **Scenario**, choose **Split hand** to play a pair of eights, **Dealer
blackjack** to see an immediate payout, or **Final hand** to start on hand
five with fresh chips. Loading a preset resets the game in the same room.

Regular blackjack rooms support 5, 10, 15 or 20 hands, invites by link
and code, and up to six CPUs. The table shows the dealer's cards and your
own cards in 3D. Refreshing keeps your seat and bet.

[Debug game list](docs/screenshots/debug-games.png) ·
[Debug blackjack](docs/screenshots/blackjack-debug.png) ·
[All-CPU auto-play](docs/screenshots/blackjack-debug-autoplay.png) ·
[Split hand](docs/screenshots/blackjack-debug-split.png) ·
[Solo game standings](docs/screenshots/blackjack-solo.png)

## Verification

Type checking, lint, formatting, the production build, 67 Vitest tests
and 17 Chromium tests passed. Chromium took back control mid-game,
played all three presets, and confirmed that a separate debug room kept
its own game. The existing Vite bundle-size warning remains.
The restarted live service passed `/healthz` and served all three presets
through `/debug/ws`.

## Next

Add a copyable debug player invite link that lets a second human join the
started room. Interactive cards and chips on the home table follow.
