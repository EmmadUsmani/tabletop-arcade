# Status report

Updated 2026-12-21 for turn 48.

- Pool has a continuous wooden frame around all six pockets, with shaped
  cushion ends and recessed pocket wells. The openings follow the table's
  shared physics dimensions. The overhead view accounts for the wider frame.
  [Overhead](docs/screenshots/pool-rails-overhead.png) ·
  [At cue height](docs/screenshots/pool-scoreboard-desktop.png) ·
  [Narrow](docs/screenshots/pool-scoreboard-narrow.png)

Static checks, 223 unit tests and 54 Playwright tests passed. Two browser
contexts saw the same rack end with a corner-pocket win. The live app
matches the tested build and passes `/healthz`. Vite still reports its
existing chunk-size warning.

Next is in-scene pool shot power, spin and cue-ball placement with a
physics-based first-contact guide for shooters and watchers.
