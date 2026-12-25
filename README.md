# Tabletop Arcade

Blackjack, pool and air hockey with friends, aboard a pixel-art night train
with realistic tables bolted to its floor. See [MISSION.md](MISSION.md) for
the product and [docs/design](docs/design/README.md) for how this version
looks, plays and is made.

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

Open http://localhost:8000. Walk along the train to pick a game, then play
now against CPUs or open a carriage for friends. Friends join by link, by
ticket number or from the departures board. `/debug` starts a private room for
any game in one click. Set `HOST` or `PORT` to change
where the server listens. The readiness endpoint is `GET /healthz`.

## Verify

```sh
bun run check
bun run test
node ./node_modules/@playwright/test/cli.js install chromium
bun run e2e
```

Playwright tests the built app on a separate port. On Linux, if Chromium
needs system libraries, add `--with-deps` to its install command. The pages
draw full 3D scenes, so `E2E_GPU=1` runs the tests in installed Chrome on the
graphics card, and `E2E_PORT` moves the test server.

## Art

`bun tools/art/bake.ts` draws every piece of pixel art into
`packages/client/public/art`. Add names to redraw only some of it, for example
`bun tools/art/bake.ts critters`. Outside assets are listed in
[docs/credits.md](docs/credits.md) and
[docs/sound-credits.md](docs/sound-credits.md).

Pool controls and rules for two to six players. [Playing Pool](docs/pool-rules.md)
