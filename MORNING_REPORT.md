# Status report

Updated 2026-12-22 for turn 61.

- The home Blackjack table deals face-down cards from the deck. Click cards
  to flip them, drop individual chips onto a stack, or pull a chip out from
  underneath to scatter the stack. [Desktop](docs/screenshots/landing-desktop.png) ·
  [Narrow](docs/screenshots/landing-narrow.png)
- Pull back and release to shoot on the home Pool table, drag and toss balls,
  or rack a fresh set. Balls roll, collide and drop into pockets using the
  shared pool simulation. [Desktop](docs/screenshots/landing-pool-desktop.png) ·
  [Narrow](docs/screenshots/landing-pool-narrow.png)
- Drag either home Air hockey mallet to hit the puck. The puck rebounds off
  the rails and respots after a goal. [Desktop](docs/screenshots/landing-air-hockey-desktop.png) ·
  [Narrow](docs/screenshots/landing-air-hockey-narrow.png)
- The playgrounds run in the browser. Each table has a reset button.
- Fixed intermittent overlapping labels in Blackjack rooms after a split.
  [Host view](docs/screenshots/blackjack-split-narrow.png) ·
  [Guest view](docs/screenshots/blackjack-split-guest-narrow.png)
- The build, static checks, 295 unit tests and all 67 Playwright tests
  passed. The live app passed `/healthz` and a browser smoke check.

The task queue is complete. New owner steering sets the next priority.
