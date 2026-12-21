# Status report

Updated 2026-12-21 for turn 54.

- Air hockey caps the puck at 4.25 m/s. Hits and push shots transfer
  less speed, and an untouched puck loses about 36% of its speed per
  second.
  [Desktop rally](docs/screenshots/air-hockey-rally-desktop.png) ·
  [Narrow rally](docs/screenshots/air-hockey-rally-narrow.png)
- In three scripted matches against the CPU, median moving-puck speed
  fell from 5.60–6.79 m/s to 1.40–2.17 m/s. The peak fell from 8.50
  to 4.25 m/s. In normal-speed all-CPU play, the median was 1.62 m/s
  and the peak was 4.03 m/s. All four matches reached seven goals.
- The build, static checks, 256 unit tests and 57 Playwright tests
  passed. The live service matches the tested build and passes
  `/healthz`.

Next is improving CPU recovery when the puck gets behind its mallet or
along its own rails, while keeping the reaction delay and imperfect aim.
