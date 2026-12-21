# Status report

Updated 2026-12-21 after turn 10.

## Available now

Create a blackjack room, share it by link or code and choose 5, 10, 15 or
20 hands. A host can play alone, invite friends or fill empty seats with
up to six CPUs. CPU seats place their own bets and hit, stand or double
after a short pause. The table shows the dealer's cards and your own cards
in 3D. Refreshing keeps your seat and bet.

[Waiting room](docs/screenshots/blackjack-room.png) ·
[Playing on desktop](docs/screenshots/blackjack-playing.png) ·
[Playing on a narrow screen](docs/screenshots/blackjack-playing-narrow.png) ·
[Solo game standings](docs/screenshots/blackjack-solo.png)

## Verification

Type checks, lint, formatting, 62 Vitest tests and 13 Chromium tests passed.
Chromium completed five hands with zero CPUs and three CPUs. Two browser
contexts in a shared room saw the same CPU hand and payout. The production
build passed with the existing 3D bundle-size warning. The restarted live
app passed `/healthz`, served the rebuilt client and completed all five
hands with six CPUs in a WebSocket smoke test.

GitHub refused the CPU update during object verification. The verified
build is live from local `main`, with publication pending.

## Next

Add the public `/debug` game list and one-click private rooms that start
with CPUs seated. Interactive cards and chips on the home table follow
the debug room work.
