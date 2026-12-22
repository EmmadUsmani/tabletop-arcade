# Status report

Updated 2026-12-22 for turn 67.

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
- Turn 67 passed the production build, static checks, all 295 unit tests
  and all 67 Playwright tests. Vite still reports its bundle-size warning.
- At normal speed, two browsers shared the Air hockey corner-stall face-off
  and the Blackjack dealer reveal and results hold. Three Pool browsers
  shared the same replay after the half-second hold.
- The restarted live service passed `/healthz`. The served home and debug
  pages and all 31 static assets matched the tested build byte for byte.
  Narrow Chromium connected, rendered all three playgrounds and followed a
  solo Pool break through the shot summary with the default Immersive preset.

The task queue is complete. New owner steering sets the next priority.
