# Status report

Updated 2026-12-22 for turn 68.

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
- The standard suite passed all 67 Playwright tests. The normal-speed
  9-ball CPU test initially timed out during the break summary. It now waits
  until both browsers have recorded the completed break before checking CPU
  aim, replay and result.
- The production build, static checks, 295 unit tests and nine Pool tests
  passed after the fix. Normal-speed checks passed for 9-ball CPU playback,
  Air hockey controls and WebSocket reconnect. Vite still reports its
  bundle-size warning.
- The restarted live service passed `/healthz`. The served home and debug
  pages and all 31 static assets matched the tested build byte for byte.
  Narrow Chromium rendered all three home tables and the debug menu and
  connected to both WebSocket endpoints.

The task queue is complete. New owner steering sets the next priority.
