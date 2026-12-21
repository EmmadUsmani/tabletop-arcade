# Status report

Updated 2026-12-21 for turn 50.

- Pool balls turn with the simulated roll, draw and side spin. The cue
  ball has red spots so players can see its rotation. Shooters and
  spectators receive the same poses, and balls retain their markings'
  final orientation when they settle.
- The key light and contact shadows stay fixed to the table as the view
  changes. Desktop and narrow pool screenshots show the updated scene.
  [Desktop](docs/screenshots/pool-shot-desktop.png) ·
  [Narrow](docs/screenshots/pool-shot-narrow.png)
- On short landscape screens, the blackjack table now gives payout
  labels more space and keeps the guest's round controls in view.
  [Seven-seat payout](docs/screenshots/blackjack-full-table-guest-landscape.png)

Static checks, 232 unit tests and all 56 Playwright tests passed. The live
app matches the tested build and passes `/healthz`. Vite still reports its
existing chunk-size warning.

Next is building a shared shot summary with the first contact, pocketed
balls, fouls and the next turn, then retaining it on the scoreboard.
