# Engineering rules

Standing rules for the autonomous build agent and anyone else working here.
`MISSION.md` is the product brief; `STEERING.md` holds newer owner
instructions and wins where they conflict.

## Owner files: never edit

- `MISSION.md`, `STEERING.md` and everything under `ops/loop/` belong to the
  owner. The loop restores them if they change.
- Report problems with them, and anything else you need from the owner, in
  `NEEDS_FROM_HUMAN.md`.

## Public repository

- This repository is public. Never commit tokens, keys, credentials, logs,
  `.env` files, anything from `~/.config` or `~/loop`, hostnames, IP
  addresses, usernames or other details of the machine or network it runs on.
  Refer to the machine only as "the build VM".
- No license file. Do not add one.

## Git

- Work on `main`. Commit each verified step with a clear message and
  `git push origin main`. Never rewrite history, force-push, change remotes or
  change the Git identity.
- Keep commits focused. Never commit build output, `node_modules`,
  Playwright reports, traces or test videos.

## Stack

- **Bun** is the runtime and package manager, with Bun workspaces:
  `packages/shared`, `packages/server`, `packages/client`.
- TypeScript strict mode. Shared message schemas use Zod.
- Server: Hono on Bun, plain WebSockets. Keep Bun-specific APIs inside one
  thin adapter so the server stays portable.
- Client: Vite, React, React Three Fiber, drei.
- Tests: Vitest for logic and physics, Playwright for end-to-end. Run them
  under Node where Bun support is unreliable.
- Physics: our own 2D engine in `packages/shared`. Don't add a physics
  library without an entry in `NEEDS_FROM_HUMAN.md` explaining why.
- Prefer few, well-known dependencies.

## Root scripts (the loop relies on these)

| Script | Does |
|---|---|
| `bun run build` | Builds every package, including the client bundle the server serves |
| `bun run start` | Starts the built server; serves the client and the WebSocket endpoint |
| `bun run check` | Typecheck, lint and format check |
| `bun run test` | Vitest unit tests |
| `bun run e2e` | Playwright end-to-end tests |

The server listens on `HOST` (default `0.0.0.0`) and `PORT` (default `8000`)
and answers `GET /healthz` with HTTP 200 when it is ready.

## The running app

- The user service `tabletop-arcade.service` runs `bun install`,
  `bun run build`, then `bun run start` from this checkout. After changing the
  app, restart it with `systemctl --user restart tabletop-arcade.service` and
  check `curl -fsS http://127.0.0.1:8000/healthz`.
- Leave the live app matching `main` at the end of every turn.
- For end-to-end tests, start a separate server on another port; don't
  disturb the live one.

## Verification

- Every change gets tests in the same commit: unit tests for rules and
  physics, Playwright for anything a player sees or does.
- Multiplayer features are proven with several Playwright browser contexts
  in one room.
- Headless Chromium renders WebGL in software. Tests may need longer
  timeouts; never treat test frame rates as real performance.
- UI changes update the screenshots in `docs/screenshots/`.
- Record the actual commands you ran and their results in `PROGRESS.md`.
  Never claim something passed that you didn't run.

## The build VM

- You may use `sudo` for packages the project needs (for example Playwright's
  browser dependencies). Note new system dependencies in `README.md`.
- Keep runtime files, test output and scratch work out of the repository or
  in `.gitignore`.
- GitHub traffic goes through a proxy that refuses `releases/latest/download`
  links. Look up the tag with
  `gh api repos/OWNER/REPO/releases/latest --jq .tag_name` and use the tagged
  `releases/download/TAG/FILE` link instead.

## Token efficiency

- Read only what the task needs. Use `rg` and `sed -n` for targeted reads.
- Quiet noisy commands (`--reporter=dot`, `| tail`), but never skip
  verifying what you changed.
