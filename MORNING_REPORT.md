# Status report

Updated 2026-12-21 after turn 44.

The home menu opens with **Single player** and **Multiplayer**. Single
player starts a private server game as soon as the player chooses settings.
Refreshing restores the game in the same tab. Multiplayer keeps room
creation, join by code or link, and the public room browser.
[Home desktop](docs/screenshots/landing-desktop.png) ·
[Home narrow](docs/screenshots/landing-narrow.png) ·
[Solo setup desktop](docs/screenshots/solo-setup-desktop.png) ·
[Solo setup narrow](docs/screenshots/solo-setup-narrow.png)

## Single player

- Blackjack seats zero to six CPUs, with a choice of hands and optional
  auto-stand. [Final standings](docs/screenshots/blackjack-solo.png)
- Pool uses 8-ball with one CPU and 9-ball with two to five CPUs.
  [Pool break](docs/screenshots/pool-solo-desktop.png)
- Air hockey plays to seven against one CPU.
  [Narrow game](docs/screenshots/air-hockey-solo-narrow.png)

Open `/debug` directly for presets, shareable debug rooms and all-CPU
auto-play. [Debug games](docs/screenshots/debug-games.png)

Static checks, 207 unit tests and 51 Playwright tests passed. Playwright
finished all three solo games and a fresh all-CPU 9-ball rack. The
restarted app matches the verified build and passes `/healthz`. Vite
still reports its existing chunk-size warning.

Next is blackjack CPU betting that responds to standings, remaining
hands and personality. The task list also tracks the latest pool aim
guide and shot cameras, plus slower air hockey and CPU recovery.
