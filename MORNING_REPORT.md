# Status report

Updated 2026-12-21 for turn 47.

- Blackjack lists each player's place, current chip balance and total bet,
  including split hands and doubles. Tied balances share a place. Rows slide
  when the order changes and respect reduced motion.
  [Desktop](docs/screenshots/blackjack-cpu-betting.png) ·
  [Narrow](docs/screenshots/blackjack-cpu-betting-narrow.png)
- Pool shows groups in 8-ball, the target ball in 9-ball, pocketed ball
  icons, and whose turn it is. On narrow screens the overhead view fits
  the table between the scoreboard and controls.
  [Desktop](docs/screenshots/pool-scoreboard-desktop.png) ·
  [Narrow](docs/screenshots/pool-scoreboard-narrow.png)
- Air hockey shows both scores in one compact panel with colors matched to
  the mallets.
  [Desktop](docs/screenshots/air-hockey-desktop.png) ·
  [Narrow](docs/screenshots/air-hockey-narrow.png)

Static checks, 217 unit tests and 54 Playwright tests passed. The live app
matches the tested build, passes `/healthz` and opens all three scoreboards
in narrow Chromium. Vite still reports its existing chunk-size warning.

Next is closing the pool rails and pocket housings, including the corners.
The in-scene controls and first-contact guide are tracked together. Pool
shot summaries and camera choices are also queued.
