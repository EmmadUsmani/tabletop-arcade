# Status report

Updated 2026-12-22 for turn 72.

- The production rebuild, static checks, 295 unit tests and all 67
  Playwright tests passed. Vite still reports its bundle-size warning.
- Four normal-speed browser checks passed. They covered Blackjack chip
  wagers by mouse and touch, shared Pool cue and spin controls, saved
  Pool camera choices, and pointer-locked Air hockey play.
- The restarted live service passed `/healthz`. All three package
  builds, both HTML routes and all 31 static assets matched the
  isolated test build byte for byte.
- Narrow Chromium rendered all three home tables and checked the solo,
  public room and debug menus without page errors.

- Pool defaults to Immersive for new players. The camera follows shots and
  shows the shooter's view while they aim. The cue ball has a subtle emblem
  that rolls with the ball. [Camera menu](docs/screenshots/pool-camera-menu-desktop.png) ·
  [Follow view](docs/screenshots/pool-follow-narrow.png)

- The home Blackjack table deals face-down cards from the deck. Click a card
  to flip it, stack individual chips, or pull a chip from the bottom of a
  stack to scatter it. [Desktop](docs/screenshots/landing-desktop.png) ·
  [Narrow](docs/screenshots/landing-narrow.png)
- Pull back the cue and release to shoot on the home Pool table. Drag and
  toss balls or rack a fresh set. The playground uses the shared pool
  simulation. [Desktop](docs/screenshots/landing-pool-desktop.png) ·
  [Narrow](docs/screenshots/landing-pool-narrow.png)
- Drag either home Air hockey mallet to hit the puck. The puck rebounds off
  the rails and respots after a goal. [Desktop](docs/screenshots/landing-air-hockey-desktop.png) ·
  [Narrow](docs/screenshots/landing-air-hockey-narrow.png)
- Blackjack split-hand labels stay separate in narrow room views.
  [Host view](docs/screenshots/blackjack-split-narrow.png) ·
  [Guest view](docs/screenshots/blackjack-split-guest-narrow.png)
- The 8-ball debug browser test now verifies that both players see the
  correct summary and winner for a clean pot or a scratch on the 8. A
  dedicated Playwright server gives the full all-CPU 9-ball test a repeatable
  rack and CPU choices.

The task queue is complete. New owner steering sets the next priority.
