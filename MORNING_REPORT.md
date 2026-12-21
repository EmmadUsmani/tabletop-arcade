# Status report

Updated 2026-12-21 after turn 14.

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
Use **Copy link** to invite another player. They can enter a nickname and
bet while the room is taking bets. If cards have been dealt, they sit
out until the next hand or a new scenario. Their seat survives a refresh.

Regular blackjack rooms support 5, 10, 15 or 20 hands, invites by link
and code, and up to six CPUs. The table shows the dealer's cards and your
own cards in 3D. Refreshing keeps your seat and bet.

[Debug game list](docs/screenshots/debug-games.png) · [Debug blackjack](docs/screenshots/blackjack-debug.png) ·
[All-CPU auto-play](docs/screenshots/blackjack-debug-autoplay.png) ·
[Split hand](docs/screenshots/blackjack-debug-split.png) · [Debug invite](docs/screenshots/blackjack-debug-invite.png) ·
[Solo game standings](docs/screenshots/blackjack-solo.png)

## Verification

Type checking, lint, formatting, the production build, 70 Vitest tests and
18 Chromium tests passed. Chromium verified copying, joining, refreshing and
wagering from the guest seat. The live service passed `/healthz` and a
two-player invite smoke test. The existing Vite bundle-size warning remains.

## Next

Make the home table interactive with limited camera orbit, clickable cards,
and draggable cards and chips that stay on the table.
