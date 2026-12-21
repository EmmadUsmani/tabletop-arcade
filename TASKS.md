# Tasks

Fix failures first. Then take the first unchecked task. Split a task when
it's bigger than one turn, and keep this list current.

## Playable blackjack demo

- [x] Shared rules engine with a six-deck shoe, totals, dealer play, doubles,
  splits, payouts, negative chips, match length and final standings.
- [x] Server game flow: host starts a match, players bet, hit, stand and
  double, and the server publishes payouts and final standings.
- [x] Basic 3D table and controls for playing through a complete match.
  Verify the playable flow with Playwright and update the screenshots.
- [x] Solo play in the same room flow. CPU seats bet and take turns, and a
  solo host can finish with or without them. Verified in Chromium.

## Debug rooms

- [x] Public `/debug` game list with one-click private, started rooms and
  seated CPUs. Keep debug rooms out of the public browser and isolate debug
  tools from regular rooms.
- [x] Debug-only all-CPU auto-play, with the option to take back control.
- [x] Debug-only blackjack presets for a split hand, dealer blackjack and
  the final hand.
- [x] Copyable debug player invite links that let a second human join the
  started room.

## Full-screen 3D games

- [x] Make the room scene fill the viewport. Move the waiting room, host
  settings and debug tools into overlays, and remove page scrolling,
  the masthead and the side-by-side layout in rooms.
- [x] Place the dealer and every occupied blackjack seat around the table.
  Use a seat-relative camera, raised card fans, separate split hands, chip
  stacks, a dealing shoe and trays.
- [x] Show chip counts, bets, totals, results, the active seat and final
  standings on the table. Keep betting, actions, the turn timer and access
  to table text in the compact HUD.
- [x] Queue blackjack deals, action cues, splits, doubles, chip transfers
  and discards. Verify their order across clients through CPU turns.
- [x] Build the client-side home table interactions. Limit camera orbit,
  flip cards on click and let cards and chips slide within the rail.
- [x] Use the interactive table as the full-screen home backdrop, with
  nickname, create, join and public room menus in overlay panels.
- [x] Let players click scene objects for actions such as bet and hit.
  Keep an accessible HUD button and keyboard shortcut for each action.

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
- [x] Host room controls: edit blackjack room settings and add or remove
  CPU seats. Verify permissions and updates across browser contexts.

## CPU pacing and sound

- [x] Pace blackjack on the server with varied CPU thinking pauses, beats
  between actions and a two-second hold on results. Verify shared timing
  across clients and add normal and fast debug auto-play with shorter
  pauses for Playwright.
- [x] Add sound effects tied to action playback and HUD events. Start audio
  after player interaction, add persistent mute and volume controls, and
  credit each recorded sound in `docs/sound-credits.md`. Test with sound off.
- [x] Add a host-controlled auto-stand room setting, off by default. When
  enabled, keep the 30-second countdown. Keep seat expiry working either way.
- [x] Allow bets from 1 to 100 in one-chip increments and round blackjack
  winnings up to whole chips. Update the controls, table chips, CPU bets
  and rules tests for odd bets.

## Blackjack follow-up

- [x] Add split to regular blackjack, including CPU splits and up to four
  hands per player.
- [x] CPU players with personalities and human-like mistakes.
- [x] Playwright: a full game with two humans and CPUs; refresh and rejoin
  mid-game; host leaving.
- [x] Polish the table labels for narrow guest views and split hands.
  Refresh desktop and narrow screenshots.

## Pool

- [x] Physics engine: collisions, rails, pockets, sliding and rolling, spin.
- [x] 8-ball and 9-ball rules.
- [x] Pool rooms and first-person shots with precise mouse aiming, power,
  spin and cue-ball placement.
- [x] Shared shot playback for every player. Playwright tests.

## Air hockey

- [x] Real-time server simulation at about 60 Hz, client smoothing.
- [x] First-person view, pointer-locked mallet, push shot.
- [x] CPU opponent. Playwright tests.
- [ ] Resolve rallies that stall when the puck gets pinned at a back corner.
