# Status report

Updated 2026-12-21 for turn 56.

- Air hockey starts in first-person. Each player can choose **Overhead view**
  in the HUD or press **V** with the rink focused or the mouse locked. The
  camera moves over the rink in about 0.6 seconds. Browsers with reduced
  motion enabled switch immediately.
- Each seat sees its own goal at the bottom. Both views support the same
  mouse, touch and keyboard controls, including switching while the mouse
  stays locked after a goal.
  [Desktop overhead](docs/screenshots/air-hockey-overhead-desktop.png) ·
  [Narrow overhead](docs/screenshots/air-hockey-overhead-narrow.png)
- Static checks, 268 unit tests, seven normal-speed hockey tests and the
  full 59-test Playwright suite passed. The live app matches the tested
  build and passes `/healthz`.

Next is modeling individual blackjack cards and chips and animating their moves.
