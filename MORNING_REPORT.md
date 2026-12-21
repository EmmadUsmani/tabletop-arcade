# Status report

Updated 2026-12-21 after turn 45.

Blackjack CPUs increase their wagers as the chip gap grows and the game
nears the end. Cautious leaders protect narrow leads and can match a small
chaser wager. Balanced and bold leaders keep their usual bet ranges. On
the last hand a trailing CPU bets enough for a regular win to pass a
leader whose score holds, up to 100 chips.

A scripted five-hand game saw a cautious CPU raise its wagers from 4 to
8, 14, 26 and 93 chips as the human pulled ahead. In a two-browser game,
one CPU reached the 100-chip cap and the other bet exactly what it needed
to move into first place if the leader's score stayed put.
[Final-hand bets, desktop](docs/screenshots/blackjack-cpu-betting.png) ·
[Narrow](docs/screenshots/blackjack-cpu-betting-narrow.png) ·
[Final standings](docs/screenshots/blackjack-standings.png)

The home menu starts private single-player games of blackjack, pool and
air hockey, or opens the multiplayer room flow. Visit `/debug` directly
for presets and all-CPU play. [Home menu](docs/screenshots/landing-desktop.png)

Static checks, 216 unit tests and 51 Playwright tests passed. The live app
matches the tested build and passes `/healthz`. Vite still reports its
existing chunk-size warning.

Next is the optional single-player nickname. An empty field will default
to “Me” and a previously entered name will be remembered. The compact
scoreboards follow, along with pool controls and cameras and air hockey
speed and CPU recovery.
