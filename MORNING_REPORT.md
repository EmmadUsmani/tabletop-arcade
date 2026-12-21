# Status report

Updated 2026-12-21 for turn 53.

- The pool HUD saves Classic, Immersive and Custom camera preferences in
  each browser. Custom sets separate views for your shots, watching others
  aim and watching their shots.
  [Desktop menu](docs/screenshots/pool-camera-menu-desktop.png) ·
  [Narrow menu](docs/screenshots/pool-camera-menu-narrow.png)
- Follow tracks the cue ball, the first ball it hits and then another
  rolling ball. Immersive flies to the next shooter's view once the balls
  stop. Stay keeps the current view through the replay.
  [Desktop Follow](docs/screenshots/pool-follow-desktop.png) ·
  [Narrow Follow](docs/screenshots/pool-follow-narrow.png) ·
  [Stay](docs/screenshots/pool-stay-narrow.png)
- Aiming remains first-person with an overhead planning peek. Cue
  placement uses overhead. Camera settings are available between shots
  so each replay keeps its selected view and shared start time.
- Static checks, 254 unit tests, all 57 Playwright tests and the build
  passed. Two browsers verified live aiming, Follow, Stay and saved
  settings. The live build matched the tested artifacts and passed
  `/healthz`.

Next is slowing air hockey with friction, gentler hits and pushes, and
a lower puck speed cap.
