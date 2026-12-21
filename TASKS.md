# Tasks

Fix failures first. Then take the first unchecked task. Split a task when
it's bigger than one turn, and keep this list current.

## Foundation

- [x] Scaffold the Bun workspace (`shared`, `server`, `client`), TypeScript
  strict, lint and format, Vitest, Playwright, and the root scripts in
  `AGENTS.md`. The server serves the built client and `GET /healthz`. The
  live service starts and the page loads.
- [x] WebSocket layer: Zod schemas for every message, request IDs for
  replies, heartbeat, reconnect with backoff. Unit tests and browser
  verification of the connection status.
- [x] Blackjack rooms: nickname, public and private creation, public room
  browser, join by code and link, host handover, rejoin token, and empty-room
  cleanup. Playwright tests with several browser contexts.
- [ ] Host room controls: edit blackjack room settings and add or remove
  CPU seats. Verify permissions and updates across browser contexts.

## Blackjack

- [ ] Rules engine in `shared`: shoe, totals, dealer play, doubles, splits,
  payouts, negative chips, hand count and final standings. Thorough unit
  tests.
- [ ] Server game flow: host starts the game, betting, turns, turn timer,
  results, standings.
- [ ] 3D table: seats, dealer, animated dealing, chips, camera at your seat,
  clear readable UI.
- [ ] CPU players with personalities and human-like mistakes.
- [ ] Playwright: a full game with two humans and CPUs; refresh and rejoin
  mid-game; host leaving.
- [ ] Polish pass and screenshots.

## Pool

- [ ] Physics engine: collisions, rails, pockets, sliding and rolling, spin.
- [ ] 8-ball and 9-ball rules.
- [ ] First-person shot view with precise mouse aiming, power and spin.
- [ ] Shared shot playback for every player. Playwright tests.

## Air hockey

- [ ] Real-time server simulation at about 60 Hz, client smoothing.
- [ ] First-person view, pointer-locked mallet, push shot.
- [ ] CPU opponent. Playwright tests.
