# Status report

Updated 2026-12-22 for turn 64.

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
- Turn 64 passed the production build, static checks, all 295 unit tests
  and all 67 Playwright tests. Vite still reports its bundle-size warning.
- The restarted live service passed `/healthz` and matched the tested
  build byte for byte. Chromium connected, rendered all three playgrounds
  and opened Air hockey solo setup.

The task queue is complete. New owner steering sets the next priority.
