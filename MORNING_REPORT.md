# Status report

Updated 2026-12-21 for turn 58.

- The pool cue ball has one small warm-gray emblem. It turns with the
  simulated spin and sits beside the strike point when lining up a break.
  [Desktop aim](docs/screenshots/pool-spin-aim-desktop.png) ·
  [Narrow Shooter’s view](docs/screenshots/pool-spin-aim-narrow.png)
- Pool opens with Immersive for players without a saved choice. It follows
  both players’ shots and shows the shooter’s live aim between shots. The
  Camera menu remembers Classic, Immersive and Custom selections.
  [Desktop Follow](docs/screenshots/pool-shot-hold-desktop.png) ·
  [Narrow Follow](docs/screenshots/pool-shot-hold-narrow.png)
- Static checks, 276 unit tests, four normal-speed pool tests and the full
  60-test Playwright suite passed. The live app matches the tested build
  and passes `/healthz`.

Next is improving the three table models and giving blackjack seats more
room. The home game picker and playgrounds follow.
