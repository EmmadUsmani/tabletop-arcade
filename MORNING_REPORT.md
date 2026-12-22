# Status report

Updated 2026-12-22 for turn 79.

- On your pool turn, press **V** to switch between first-person aim and
  the overhead planning view. The HUD labels the shortcut and uses the
  same smooth flight for the key and the button.
- Playwright verified both directions, saved Custom camera preferences
  after reload, and shortcut suppression during placement, with a text
  field focused, and with Ctrl, Alt or Cmd held. Refreshed ten pool
  screenshots, including desktop, narrow and landscape layouts.
- Static checks, the production build, all 295 unit tests and all 68
  Playwright tests passed. Three additional checks passed at production
  timing, covering the pool shortcut, pool camera presets and air hockey
  pointer lock. Vite still reports its bundle-size warning.
- The restarted live service passed `/healthz`. All three package builds,
  both HTML routes and all 31 served assets matched the isolated build.

Next is recorded pool sound synchronized to shot replay, followed by
air hockey sound. The tasks share the browser's mute and volume settings.
The owner also queued a pool aim-guide setting and air hockey CPU
difficulty after the sound work.
No owner decisions are pending.
