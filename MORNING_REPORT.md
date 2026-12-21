# Status report

Updated 2026-12-21 after turn 46.

Single-player setup now shows a gray “Me” placeholder. Starting with the
field blank seats the player as “Me”. A typed solo nickname is saved in the
browser and filled in on the next visit.
[Solo setup, desktop](docs/screenshots/solo-setup-desktop.png) ·
[Narrow](docs/screenshots/solo-setup-narrow.png)

Browser tests verified default seating, recall after a reload and the
required multiplayer nickname. Static checks, 216 unit tests and 53
Playwright tests passed. The live app matches the tested build and passes
`/healthz`. Vite still reports its existing chunk-size warning.

Next is the compact scoreboard in each game. Pool follow-up includes
server-built shot summaries in the scoreboard's recent turns and saved
camera choices for three shooting and watching situations with Classic,
Immersive and Custom presets.
