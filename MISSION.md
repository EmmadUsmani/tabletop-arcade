# MISSION: Tabletop Arcade

The owner's brief. Every autonomous iteration reads it first. Do not edit this
file. `STEERING.md` holds newer owner instructions and overrides this file
where they conflict. If something here is unclear or impossible, record it in
`NEEDS_FROM_HUMAN.md`, make the most reasonable call, and keep working.

## 1. Product

A browser platform of **3D multiplayer tabletop games** that friends play
together in **rooms**. Every game is fully 3D and animated, with immersive
camera work, not a flat board viewed from above. It is for entertainment:
games should feel lively, readable and fun, not like a casino or a simulator.

Build the games in this order. Finish each to a playable, polished,
tested state before starting the next.

1. **Blackjack** (turn-based)
2. **Pool** (turn-based shots, real-time physics playback)
3. **Air hockey** (real-time)

Inspiration for feel, pacing and camera work: Nintendo's *Clubhouse Games*
and *Wii Play*. The look may be openly inspired by these and other games:
their mood, colors, materials, lighting, UI style and motion. Make it our
own rather than a one-to-one recreation of a specific game's screens,
models, characters or branding, and never use assets taken from
Nintendo's or other commercial games.

The project is non-commercial, and not everything has to be made from
scratch. Models, textures, environment maps, fonts, sounds, code and any
other material may come from outside sources under a free-to-use license,
including licenses that allow only non-commercial use. This repository is
public, so the license must also allow redistributing the files. Follow
each license's terms, such as credit, and list the source, author and
license in `docs/credits.md` (sounds in `docs/sound-credits.md`).

Controls: keyboard and mouse (standard web pointer controls). Controller
and touch support are out of scope for now.

## 2. Rooms

"Room" is the only term for a game session (not lobby, table or match).

- A player picks a **nickname**. There are no accounts and no sign-in.
- Anyone can **create a room** for one game and choose its settings.
- Rooms are **public** or **private**.
  - Public rooms appear in a **public room browser** that lists the game,
    room name, seats taken and status (waiting or playing).
  - Private rooms do not appear in the browser.
- Every room, public or private, can be shared two ways: a **short room
  code** and a **link**. Anyone with either can join. There is no approval
  step for private rooms yet.
- The creator is the **host**. The host changes settings and starts the
  game. If the host leaves, the host role passes to the next player.
- A token stored in the browser lets a player who refreshes or briefly
  disconnects **rejoin their seat**.
- The host can fill empty seats with **CPU players** where the game
  supports them (see each game).
- An empty room closes after a short grace period.
- A **single-player** mode: pick a game and the number of CPUs, then play
  right away in a private server room.

Later, not now: approval to join private rooms, allow and block lists,
spectators, accounts.

## 3. Games

Seats count humans and CPUs together.

| Game | Seats | Modes | CPU players |
|---|---|---|---|
| Blackjack | 1–7 | Fixed 5, 10, 15 or 20 hands; most chips wins | Yes |
| Pool | 2–6 | 8-ball for 2 players; 9-ball rotation for 3–6 | Yes |
| Air hockey | 2 | First to 7 goals | Yes |

### 3.1 Blackjack

- Chips are **points**, not money. Each player starts with **100 chips**.
- Bets go from **1 to 100 in steps of 1**. A blackjack pays 3:2, rounded
  up to a whole chip.
- Chips may go **negative**, with no limit. A player in the negative keeps
  betting normally.
- Rules: 6-deck shoe, dealer stands on soft 17, blackjack pays 3:2,
  double down on any first two cards, split up to 3 times (4 hands).
  No surrender or insurance at first.
- The host picks the number of hands: 5, 10, 15 or 20. After the last
  hand, the player with the most chips wins and the room shows final
  standings.
- A turn timer stands automatically for an idle player.
- 3D table with a dealer area, animated dealing, flipping, chip stacks and
  clear seat labels. The camera sits at your own seat.

### 3.2 Pool

- **First-person shot view.** When it's your shot, the camera sits behind
  the cue ball, looking down the cue toward the object ball, as a player
  sees it. The mouse aims with fine precision; a separate control sets
  power and where the cue strikes the cue ball (spin). A brief overhead
  view is allowed for planning, but the shot itself is taken from the
  first-person view.
- Other players watch the shot play out in 3D.
- 8-ball for 2 players; 9-ball rotation for 3–6. Standard fouls and
  ball-in-hand, simplified where needed and documented.
- Physics feels like real pool: balls slide then roll, spin (draw, follow,
  side) affects the cue ball, cushions rebound believably, pockets accept
  balls convincingly.

### 3.3 Air hockey

- **First-person view** from behind your own end of the table.
- The mouse controls your **mallet** directly and precisely (use pointer
  lock while playing). A click gives a short push or lunge shot.
- The puck glides with low friction; the mallet passes its velocity to the
  puck on contact. Goals, a score display and a short celebration.
- First to 7 goals wins.

### 3.4 CPU players

CPUs exist to make games fun, never to play perfectly.

- Blackjack CPUs mostly follow standard strategy but make human-like
  mistakes on purpose, vary their bets, have a visible personality
  (for example cautious or reckless) and pause briefly to "think".
- The air hockey CPU has a reaction delay, a top speed and imperfect aim.
- Pool CPUs pick sensible legal shots and aim with deliberate noise.
- Start with one medium difficulty per game. Design so that easy and hard
  are just different mistake and noise settings, to add later.

## 4. Architecture

- **Runtime:** Bun runs the server. Keep the code portable: no Bun-only
  APIs outside a thin adapter, so the server could move to Node, Deno or a
  hosted platform later.
- **Monorepo:** Bun workspaces with three packages:
  - `shared`: Zod schemas for every WebSocket message, shared types, game
    rules and the physics engine.
  - `server`: Hono. Serves the built client bundle and the WebSocket
    endpoint. Owns all room and game state.
  - `client`: Vite, React, React Three Fiber and drei.
- **Networking:** plain WebSockets (no Socket.IO) through Hono's WebSocket
  helper. Every message is validated with its Zod schema on both ends. Our
  own thin layer adds request IDs for replies, a heartbeat, and reconnect
  with backoff using the rejoin token.
- **Server-authoritative.** The server decides every game outcome. Clients
  send intents (bet, hit, shot parameters, mallet position), never results.
- **Physics:** our own small 2D engine in `shared`, run identically on
  server and client. Exact circle-circle and circle-rail collisions,
  sliding and rolling friction, simplified spin for pool. Fixed timestep;
  the real-time games simulate on the server at about 60 Hz. The client
  moves your own mallet immediately and smooths other objects between
  server updates. Pool shots: the server simulates the shot and every
  client plays back the same result. Visual effects, animations and the
  home playgrounds may use a 3D physics library such as Rapier; game
  outcomes always come from our own engine.
- **State:** in server memory only, behind a small storage interface so
  Redis could replace it later. A server restart ends all rooms; that is
  acceptable.
- **Config:** through environment variables (port, host). No paths or
  hostnames tied to one machine.

Later, not now: a Dockerfile and hosting outside the home network, Redis,
WebRTC data channels or WebTransport for lower latency, controller support.

## 5. Quality bar

- TypeScript strict mode everywhere. Lint and format checks pass.
- **Vitest** unit tests for rules, scoring and physics (for example: every
  blackjack payout, soft and hard totals, split and double edge cases,
  negative balances; pool collisions, pocketing and fouls; air hockey goals).
- **Playwright** end-to-end tests with several browser contexts in one room:
  create, share by code and by link, join, play to the end, refresh and
  rejoin, host leaving. These are the main proof that multiplayer works.
- Headless Chromium renders WebGL in software. That's fine for tests; don't
  treat frame rates measured in tests as real performance.
- Screenshots of each game's key screens in `docs/screenshots/`, updated
  when the UI changes.
- The running server passes `/healthz`.

## 6. Repository rules

- This repository is **public**. Never commit tokens, keys, logs, the
  contents of `~/.config`, hostnames, IP addresses or other details of the
  machine or network it runs on.
- Work on `main`. Commit each verified step and push. Never rewrite history,
  force-push or change remotes.
- No license file. Do not add one.
- Keep `README.md` current: what the project is, how to install, run, test
  and play it.
