# Tabletop Arcade

3D multiplayer tabletop games in the browser: blackjack, pool and air
hockey, played with friends in shared rooms. See [MISSION.md](MISSION.md).

An autonomous Codex loop builds it. See [ops/loop/README.md](ops/loop/README.md).
Status: [MORNING_REPORT.md](MORNING_REPORT.md).

Owner skills for coding agents live in [.claude/skills](.claude/skills):
`status-check` (how is it going), `steer` (write approved steering) and
`vm-control` (start, stop or check the build VM on homebox).

## Run locally

Use Bun 1.5 or later and Node.js 24 LTS. Bun installs dependencies and runs
the server. Vite, Vitest and Playwright run under Node.

```sh
bun install
bun run build
bun run start
```

Open http://localhost:8000 to create a Blackjack, Pool or Air hockey room,
join a public room or use a friend's room code. Set `HOST` or `PORT` to change
where the server listens. The readiness endpoint is `GET /healthz`.

## Verify

```sh
bun run check
bun run test
node ./node_modules/@playwright/test/cli.js install chromium
bun run e2e
```

Playwright tests the built app on a separate port. On Linux, if Chromium
needs system libraries, add `--with-deps` to its install command. Use
`UPDATE_SCREENSHOTS=1 bun run e2e` to refresh the
[landing page and room screenshots](docs/screenshots/).

Pool controls and rules for two to six players. [Playing Pool](docs/pool-rules.md)

## Lantern Terrace edition

[Design notes and captures](docs/design/README.md)

Choose a table for instant CPU play, or use Solo settings for a custom game. Play with friends opens room creation, the public list and Join by code. Share a private room link from the waiting screen before starting.

- **Blackjack** — click a chip to wager immediately or type a custom amount.
- **Pool** — drag the cloth to aim, press V to pick a line from above and V again to return. Hold Space to charge and release to shoot. You can also pull the cue or use the sliders.
- **Air hockey** — move the mouse over the rink to steer, click to push. Lock mouse switches to relative motion. Press V for overhead.
