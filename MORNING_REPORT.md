# Status report

Updated 2026-12-21 after turn 43.

Open `/debug` directly to launch blackjack, 8-ball, 9-ball or air hockey
with CPUs already seated. The game picker and invite screen use the same
full-screen 3D menu layout as the home page. The home page no longer links
to debug games.
[Desktop](docs/screenshots/debug-games.png) ·
[Narrow](docs/screenshots/debug-games-narrow.png)

## Debug rooms

- The host can load scenarios and watch all-CPU play at normal or fast
  speed. Copyable invites let a second human join and debug rooms stay
  private.
- Pool presets cover the break, ball in hand, one ball left before the 8 or
  9, and a shot on the 8.
  [Desktop](docs/screenshots/pool-debug-desktop.png) ·
  [Narrow](docs/screenshots/pool-debug-narrow.png)
- Air hockey presets cover 6–6, a center face-off and the puck in the host's
  half.
  [Desktop](docs/screenshots/air-hockey-debug-desktop.png) ·
  [Narrow](docs/screenshots/air-hockey-debug-narrow.png)

## Regular rooms

- Blackjack supports splits, whole-chip bets and optional auto-stand.
  [Table](docs/screenshots/blackjack-full-table.png)
- Medium pool CPUs break, place the cue after fouls and play both 8-ball
  and 9-ball. [Controls and rules](docs/pool-rules.md)
- Air hockey supports one CPU opponent and play to seven.
  [Narrow CPU game](docs/screenshots/air-hockey-cpu-narrow.png)

Static checks, 197 unit tests and 48 Playwright tests passed. The restarted
app matches the verified build and passes `/healthz`. The existing Vite
chunk-size warning remains.

Next is the home choice between Single player and Multiplayer, with a
private solo game that starts as soon as the player picks settings.
