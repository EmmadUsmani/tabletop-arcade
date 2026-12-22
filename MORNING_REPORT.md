# Status report

Updated 2026-12-22 for turn 60.

- The Play menu shows Blackjack, Pool and Air hockey. Selecting a game
  changes the 3D backdrop and menu colors and carries the choice into Single
  player and Multiplayer setup.
- One camera flies between tables and follows the browser's reduced-motion
  preference. The Blackjack backdrop still supports orbiting, flipping cards
  and sliding pieces.
- Blackjack home view. [Desktop](docs/screenshots/landing-desktop.png) ·
  [Narrow](docs/screenshots/landing-narrow.png)
- Pool home view. [Desktop](docs/screenshots/landing-pool-desktop.png) ·
  [Narrow](docs/screenshots/landing-pool-narrow.png)
- Air hockey home view. [Desktop](docs/screenshots/landing-air-hockey-desktop.png) ·
  [Narrow](docs/screenshots/landing-air-hockey-narrow.png)
- Static checks, 290 unit tests, 12 targeted browser cases and the full
  61-test Playwright suite passed. The live app passes `/healthz`.

Next are interactive home playgrounds for Blackjack, Pool and Air hockey.
