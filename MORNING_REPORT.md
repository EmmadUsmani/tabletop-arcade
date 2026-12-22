# Status report

Updated 2026-12-22 for turn 76.

- Static checks, the production rebuild, 295 unit tests and all 67
  Playwright tests passed. Vite still reports its bundle-size warning.
- Five browser checks passed with production timing. Blackjack's dealer
  reveal and payouts stayed in sync across two seats, three pool browsers
  shared the same shot playback, and each browser kept its own camera
  preset. Air hockey resumed at the same score after a corner stall, and
  a disconnected player rejoined while another player stayed in the room.
- The restarted live service passed `/healthz`. All three package builds,
  both HTML routes and all 31 served assets matched the isolated build
  byte for byte.
- Desktop and narrow Chromium rendered all three live home tables and
  verified the solo menus, public room browser and debug menu without
  page errors.

- Pool defaults to Immersive for new players. The camera follows shots and
  shows the shooter's view while they aim. The cue ball's subtle emblem
  rolls with the ball. [Camera menu](docs/screenshots/pool-camera-menu-desktop.png) ·
  [Follow view](docs/screenshots/pool-follow-narrow.png)
- The 8-ball debug test checks the summary and winner in both browsers
  after a clean pot or scratch on the 8. The all-CPU 9-ball test plays
  through to a winner with a repeatable rack and CPU choices.
- The home playgrounds can be used while choosing a game.
  [Blackjack](docs/screenshots/landing-desktop.png) ·
  [Pool](docs/screenshots/landing-pool-desktop.png) ·
  [Air hockey](docs/screenshots/landing-air-hockey-desktop.png)

The task queue is complete. New owner steering sets the next priority.
