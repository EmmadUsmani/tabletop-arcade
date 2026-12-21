# Status report

Updated 2026-12-21 for turn 52.

- Pool now flies from the aiming view to overhead, holds a still table
  for half a second and starts the replay on a shared server schedule.
  Players who reconnect during a shot resume at the current point.
  [Desktop](docs/screenshots/pool-shot-hold-desktop.png) ·
  [Narrow](docs/screenshots/pool-shot-hold-narrow.png)
- The same sequence runs for human and CPU shots. Reduced motion switches
  directly to overhead and shows the resting layout at the scheduled start.
  Fast debug auto-play uses a shorter flight and hold.
  [Desktop replay](docs/screenshots/pool-shot-desktop.png) ·
  [Narrow replay](docs/screenshots/pool-shot-narrow.png)
- After each replay, the shot card shows the ruling and next turn. The
  scoreboard keeps the three most recent shots.
  [Shot summary](docs/screenshots/pool-summary-desktop.png)
- Static checks, 242 unit tests and all 56 Playwright tests passed. The
  live app matches the tested build and passes `/healthz`. Tabs opened
  before the rollout need a refresh to use the new replay protocol.

Next is adding saved camera choices for your own shots, watching others
aim, and watching others shoot, with Classic, Immersive and Custom presets.
