# Status report

Updated 2026-12-21 after turn 42.

Pool and air hockey now have private debug rooms. Next, the debug menu gets
a full-screen 3D backdrop and the home page drops its debug link.

Static checks, 197 unit tests and 45 Playwright tests passed. The four
focused debug tests passed again after the narrow layout fix. The restarted
app passed `/healthz` and both new debug rooms worked in live Chromium.

## Debug rooms

Open `/debug` to launch blackjack, 8-ball, 9-ball or air hockey with CPUs
already seated. The host can load a preset and switch on all-CPU play at
normal or fast speed. A copied pool or air hockey invite hands a CPU's seat
to the joining player. Debug rooms stay out of the public room browser.

- Pool presets cover the break, ball in hand, one ball left before the 8 or
  9, and a shot on the 8.
  [Desktop](docs/screenshots/pool-debug-desktop.png) ·
  [Narrow](docs/screenshots/pool-debug-narrow.png)
- Air hockey presets cover 6–6, a center face-off and the puck in the
  host's half.
  [Desktop](docs/screenshots/air-hockey-debug-desktop.png) ·
  [Narrow](docs/screenshots/air-hockey-debug-narrow.png)

## Regular rooms

- Blackjack supports physical card and chip stacks, splits, whole-chip
  bets, optional auto-stand and saved audio settings.
  [Table](docs/screenshots/blackjack-full-table.png)
- Pool supports medium CPUs for 8-ball and 9-ball. CPUs break, place the
  cue ball after a foul and share the same shot playback as human players.
  [Controls and rules](docs/pool-rules.md)
- Air hockey supports one CPU opponent. Play to seven with the mouse,
  keyboard or touch.
  [Narrow CPU game](docs/screenshots/air-hockey-cpu-narrow.png)
