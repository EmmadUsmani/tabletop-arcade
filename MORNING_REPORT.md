# Status report

Updated 2026-12-21 for turn 51.

- Everyone in a pool room now sees the same shot card when the balls stop,
  including for CPU shots. It names the shooter, marks the first hit as
  legal or illegal, shows pocketed balls, explains fouls, and calls out
  group assignments, rack results and who shoots next.
  [Desktop](docs/screenshots/pool-summary-desktop.png) ·
  [Narrow](docs/screenshots/pool-summary-narrow.png)
- Normal play holds the card for 2.5 seconds, then opens the next turn
  and records the shot in the scoreboard's last three turns. Fast debug
  auto-play uses a shorter pause. History survives reconnecting and
  placing the cue ball.
  [Scoreboard and ball in hand](docs/screenshots/pool-placement-narrow.png)
- On short landscape screens, the aim controls fit beside the scoreboard.
  Shoot, Place cue ball and Table text stay visible after cue placement.
  [Short landscape](docs/screenshots/pool-history-landscape.png)
- Static checks, 241 unit tests and all 56 Playwright tests passed.
  The live app matches the tested build and passes `/healthz`.
  Vite still reports its existing chunk-size warning.

Next is synchronizing pool shot playback after a smooth camera flight
and a half-second hold.
