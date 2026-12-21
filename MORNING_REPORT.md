# Status report

Updated 2026-12-21 for turn 49.

- Pool players can pull and release the cue, move the spin dot and drag
  the cue ball into place. Legal drops commit on release. The HUD
  controls remain available from the keyboard.
  [Placement](docs/screenshots/pool-placement-narrow.png)
- Shooters and watchers see the same first-contact guide while humans
  and CPUs aim. The ring turns red for an illegal first ball. The short
  amber and teal paths show the object and cue ball responses.
  [Desktop](docs/screenshots/pool-guide-desktop.png) ·
  [Narrow](docs/screenshots/pool-guide-narrow.png)

Static checks, 229 unit tests and 55 Playwright tests passed. The browser
tests covered shared guide rendering, cue and spin gestures, and touch
placement. The live app matches the tested build and passes `/healthz`.
Vite still reports its existing chunk-size warning.

Next is rotating pool balls from recorded physics spin and checking that
lighting and shadows stay fixed.
