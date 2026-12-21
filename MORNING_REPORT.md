# Status report

Updated 2026-12-21 for turn 55.

- The air hockey CPU moves back toward its goal when a puck gets behind
  its mallet. It clears from behind when it has room and uses a glancing
  bank near the corners. Pucks pinned against both rails still get a
  face-off.
  [Desktop recovery](docs/screenshots/air-hockey-recovery-desktop.png) ·
  [Narrow recovery](docs/screenshots/air-hockey-recovery-narrow.png)
- The CPU guards a little deeper and reads short side-rail bounces. It
  keeps its reaction delay, mallet speed and imperfect aim. It saved
  2,480 of 3,280 scripted shots, up from 2,467, and a normal-speed all-CPU
  match finished 7–6 in 69 seconds.
- Pool spectators receive the shooter's final aim and spin when several
  updates arrive together. The server relays the latest update when its
  throttle interval ends and discards it if the shot has already started.
  [Shooter's view](docs/screenshots/pool-spin-aim-desktop.png) ·
  [Spectator's view](docs/screenshots/pool-spin-aim-narrow.png)
- The build, static checks, 263 unit tests and 59 Playwright tests passed.
  The live app matches the tested build and passes `/healthz`.

Next is an air hockey overhead view with a smooth flight from first-person.
