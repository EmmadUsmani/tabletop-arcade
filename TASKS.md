# Tasks

Fix failures first. Then take the first unchecked task. Split a task when
it's bigger than one turn, and keep this list current.

## Single player, pool CPU and debug

- [x] Add medium pool CPUs for 8-ball and 9-ball, including the break,
  ball-in-hand placement, noisy aim, varied power and spin, and a thinking pause.
- [x] Add private debug rooms for pool and air hockey with one-click start,
  CPU auto-play with speed control, and copyable invites. Add pool presets
  for the break, ball in hand, one ball left and a shot on the 8. Add air
  hockey presets for 6–6, a face-off and the puck in your half.
- [x] Give `/debug` the full-screen 3D menu style and remove home links to it.
- [x] Make Single player and Multiplayer the first home choice. Let solo
  players pick the game, CPU count and settings and start in a private server
  room. Verify all three solo games and all-CPU pool through a winner.

## Gameplay follow-up

- [x] Add V to switch between pool's first-person aim and overhead planning
  views. Label the control and verify the saved camera settings persist.
- [ ] Synchronize recorded pool sounds to shot replays, scale impacts and
  cap simultaneous clicks. Share blackjack's saved mute and volume
  controls. Test the sound mapping and click cap and credit the recordings.
- [ ] Synchronize recorded air hockey sounds to live play, scale rail
  impacts and use the same saved mute and volume controls. Test the sound
  mapping and credit the recordings.
- [ ] Add a pool Aim guide setting, on by default, to room creation, the
  waiting room and single-player setup. Apply it to human and CPU guide
  visibility. Verify the setting in a watcher's browser and capture it.
- [ ] Add Easy, Medium and Hard air hockey CPUs using reaction time, top
  speed and aim noise. Use the current profile as the Medium default.
  Offer the setting in rooms, single player and debug. Test and capture
  the setting and measure goals conceded across the three difficulties.
- [x] Give the pool cue ball one subtle emblem and make Immersive the default
  camera preset for players without a saved choice. Verify the default and
  update the pool screenshots.
- [x] Make blackjack CPU bets track the standings, the remaining hands and
  CPU personality. Verify their response to a growing human lead.
- [x] Make the solo nickname optional with a "Me" placeholder and default.
  Remember a previously typed name and verify that a blank name seats Me.
- [x] Add a persistent compact scoreboard to blackjack, pool and air hockey.
- [x] Close the pool rails and pocket housings, including the corners.
- [x] Support shot power, spin and cue placement directly on the table, with
  the HUD and keyboard as backups. Add a physics-based first-contact aim
  guide for both camera views, visible to everyone while human and CPU
  shooters line up their shots.
- [x] Rotate pool balls from simulated spin and keep lighting and shadows fixed.
- [x] Build pool shot summaries on the server and send them with the replay.
  Show the summary for about 2.5 seconds, then keep it in the scoreboard's
  recent turns.
- [x] Synchronize pool playback after a smooth camera flight and a short
  hold.
- [x] Add saved pool camera choices for your shots, other players' aim and
  other players' shots, with Classic, Immersive and Custom presets.
- [x] Slow air hockey with friction, a puck speed cap around half the
  current cap, and gentler hits and pushes. Measure rally and peak speeds.
- [x] Improve air hockey CPU recovery behind its mallet and along the rails.
  Keep the reaction delay and aim noise.
- [x] Add an air hockey overhead view with a smooth transition from
  first-person.

## Look and playgrounds

- [x] Model blackjack cards and chips individually and animate their moves.
- [x] Improve all three table models and give blackjack seats more room.
- [x] Add a home game picker with a matching backdrop and camera flights.
- [x] Build client-side home playgrounds for dealing and stacking chips,
  shooting and racking pool balls, and moving the air hockey puck with either
  mallet. Verify each on desktop and narrow screens.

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
- [x] Shared shot playback for every player. Playwright tests include
  shared CPU aim and playback after the break summary at normal speed.

## Air hockey

- [x] Real-time server simulation at about 60 Hz, client smoothing.
- [x] First-person view, pointer-locked mallet, push shot.
- [x] CPU opponent. Playwright tests.
- [x] Resume stalled back-corner rallies with a neutral face-off.
