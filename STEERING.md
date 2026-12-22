# STEERING

The owner's running instructions. The build agent reads this before every
turn and must not edit it. Newer entries win over older ones and over
`MISSION.md`.

## Current

### 2026-12-22: aim guide setting and air hockey difficulty

Why: these were the two "later, not now" items. The owner wants them now.

Priority: after "sound for pool and air hockey, V for the pool view".

1. **Aim guide on or off.** A pool room setting, "Aim guide", on by
   default. The host sets it when creating the room or in the waiting
   room, and it is also in the single-player setup. When off, no
   player sees the ghost ball or the guide lines, for human or CPU
   shots. It does not change how the CPUs aim.
2. **Air hockey CPU difficulty.** Easy, Medium and Hard as a room
   setting, Medium by default, also in the single-player setup and the
   debug presets. Build them only from the existing reaction delay,
   top speed and aim noise, as MISSION.md says. Medium stays as it is
   today. Easy is clearly beatable by a new player. Hard still makes
   mistakes and can be beaten.

Done when: unit tests cover the three difficulty settings, a measured
CPU-vs-CPU or scripted run shows Easy concedes more goals than Medium
and Medium more than Hard, a Playwright test creates a pool room with
the aim guide off and checks that a watcher sees no guide, and the
screenshots show both settings.

### 2026-12-21: sound for pool and air hockey, V for the pool view

Why: blackjack has sound, but pool and air hockey are silent. Air hockey
has a V shortcut for its view, and pool should match.

Priority: do these after the tasks already in progress, before the
home picker and playgrounds. V first (small), then sound.

1. **V switches the pool view.** On your own shot, V toggles between
   the first-person aim view and the overhead planning peek, exactly
   like the "Overhead view" button, with the same smooth flight. It
   does not change the saved camera settings. Ignore it while typing in
   a text field, and with Ctrl, Alt or Cmd held, as air hockey does.
   Show the key on the button (for example "Overhead view (V)") and in
   both games' controls help.
2. **Sound effects in pool and air hockey,** following the blackjack
   sound rules in "CPU pacing and sound effects" (free recorded
   effects, CC0 preferred, credits in `docs/sound-credits.md`, a few MB
   in total, no music, tests run muted).
   - Pool: the cue strike, louder with power; ball-on-ball clicks and
     cushion thuds, scaled by impact speed; balls dropping into a
     pocket; a foul; your turn; a win or loss. Play them from the
     shot's collision events in time with the replay, so every
     player hears the same thing at the same moment. Cap simultaneous
     clicks so the break doesn't turn into noise.
   - Air hockey: mallet hits and the push shot, the puck off the rails
     scaled by speed, a goal, the face-off, a win or loss.
   - Use the same mute and volume control in all three games, one
     setting remembered in the browser.

Done when: unit tests cover the mapping from collision events to
sounds and the click cap, a Playwright test checks that V toggles the
pool view and leaves the saved camera choice unchanged, and
`docs/sound-credits.md` lists every new file.

### 2026-12-21: plain cue ball, Immersive by default

Why: the red dots on the cue ball look odd, and the owner wants the
Immersive camera as the starting point.

Priority: small; do it next, before the remaining look and playground
tasks.

1. Replace the cue ball's red dots with a single small emblem in a
   soft tone, slightly darker than the ball (original design, no real
   brand). It should be easy to see rolling in Follow and Shooter's
   view, and barely noticeable overhead. The numbered balls keep
   rotating from the simulated spin. The spin dot in the HUD, which
   shows where the cue strikes, stays.
2. Make **Immersive** the default pool camera preset (Follow,
   Shooter's view, Follow). This replaces "Classic (the default)" in
   "pool camera choices". A player who already picked a preset in the
   camera menu keeps it. Classic and Custom stay in the menu.

Done when: a unit test checks that a browser with no saved choice gets
Immersive, and the pool screenshots are updated with the new cue ball.

### 2026-12-21: pool camera choices

Why: the owner wants to stay in first-person or follow views, even while
watching other players, and to choose this per situation.

Priority: replaces item 4 ("Pool shot camera modes") of "air hockey CPU
and speed, pool shot camera". Everything else there stands.

1. Aiming stays first-person, with the overhead planning peek, as in
   MISSION.md.
2. Three camera settings per player, remembered in the browser:
   - **My shots:** Follow, Overhead or Stay (keep my aiming view).
   - **Watching others aim:** Overhead, or Shooter's view (first-person
     behind their cue ball, following their live aim).
   - **Others' shots:** Follow, Overhead or Stay (keep my current view).
3. Presets: **Classic** (overhead except for your own aiming; no longer
   the default, see "plain cue ball, Immersive by default"), **Immersive** (Follow, Shooter's view, Follow) and
   **Custom**. Show the presets in the HUD's camera menu, with the three
   settings under Custom.
4. Follow works as already described: the cue ball, then the first ball
   hit, then other moving balls, then back out when everything stops.
   With Immersive, "back out" returns to the next shooter's view
   instead of overhead.
5. Every change of view is a smooth flight, never a cut. The shot
   sequence's fly-out and half-second hold apply to whichever view the
   settings pick.
6. Ball-in-hand placement keeps the overhead view for now.

Done when: unit tests cover the camera choice for each setting and turn
situation, a two-browser Playwright test runs a shot with the shooter
on Follow and the watcher on Shooter's view, and the screenshots show
the camera menu.

### 2026-12-21: pool turn summaries

Why: after a shot it's hard to tell what happened: what went in, whether
it was a foul, and whose turn is next.

Priority: part of the pool work in "the games play better". It replaces
the "show the result" step there.

1. When the balls stop, everyone sees a short summary card for the
   shot, CPU shots included:
   - the shooter;
   - the first ball hit, marked legal or not;
   - balls pocketed, shown as ball icons;
   - any foul, with its reason in plain words (scratch, wrong ball
     first, no rail after contact, ball off the table);
   - any change of state: groups assigned ("Sam is solids"), a win
     or loss on the 8 or 9;
   - what happens next: "Sam shoots again", "Alex's turn", or "Ball in
     hand for Alex".
2. The server builds the summary from the shot and the rules engine and
   sends it with the shot replay, so every client shows the same thing.
3. It stays up about 2.5 seconds, then shrinks into a one-line entry in
   the pool scoreboard's recent-turns list (the last few turns), and the
   next turn begins. It never blocks input for longer than that.

Done when: unit tests build summaries for a clean pot, a scratch, a
wrong-ball foul, a group assignment and a winning 8, a Playwright test
shows the card for a shot in two browsers, and the screenshots include
it.

### 2026-12-21: single player doesn't need a nickname

Why: a solo player shouldn't have to type a name to start.

Priority: a small fix to the single-player menu; do it next.

- In single player, the nickname is optional. The field shows "Me" as
  grayed-out placeholder text, and an empty field starts the game as
  "Me".
- A nickname the player has typed before is still remembered and filled
  in.
- Multiplayer is unchanged.

Done when: a Playwright test starts a single-player game with the
nickname field left empty, and the player's seat is named "Me".

### 2026-12-21: air hockey CPU and speed, pool shot camera

Why: owner play-testing. The air hockey CPU gives up when the puck gets
behind it, the puck is far too fast, and in pool the shot starts before
the camera has settled.

Priority: part of "the games play better", in its air hockey and pool
items.

1. **Air hockey CPU recovers.** When the puck is behind its mallet or
   stuck near its own rails and corners, it gets back goal-side, defends
   the goal, then clears the puck. It never freezes or wanders. Defend a
   little better overall, but keep it beatable: no perfect saves, and
   keep the reaction delay and aim noise.
2. **Air hockey is slower overall**, beyond the friction already asked
   for. Lower the puck's top speed to about half of today's 8.5 m/s, and
   lower the speed that mallet hits and push shots give the puck, so a
   typical rally is easy to follow. Tune by playing CPU matches, and
   record typical and top puck speeds in PROGRESS.md.
3. **Pool shot sequence.** When a player shoots, everyone's camera first
   flies smoothly to its shot view, then holds for about half a second,
   and only then does the shot play. All clients start playback at the
   same moment.
4. **Pool shot camera modes** (replaced by "pool camera choices"; kept
   for its description of Follow), chosen per player in the HUD and
   remembered in the browser:
   - **Overhead** (the default): the sequence above, watched from above.
   - **Follow:** a camera low over the table follows the cue ball, then
     switches to the first ball it hits. When the followed ball is
     pocketed or stops, it moves to another ball still in motion. When
     everything stops, it flies back to overhead and shows the result.
   - Every switch is a smooth flight, never a cut. Keep the follow camera
     steady: damp turns, stay above the cloth and out of the rails, and
     don't swing too fast.

Don't: add air hockey difficulty levels yet.

Done when:
- a unit test shows the air hockey CPU recovering a puck behind its
  mallet in each corner;
- tests check the slower speeds;
- a Playwright test runs a pool shot in each camera mode;
- the screenshots show the follow camera.

Later, not now: easy, medium and hard air hockey CPUs as a room setting,
built from the existing reaction, speed and aim-noise settings.

### 2026-12-21: pool shot preview

Why: aiming is hard to judge in first person. The owner wants a modest
aim guide like the ones in casual pool games, not a full shot preview.

Priority: part of the pool work in "the games play better", built
together with the in-scene cue controls.

1. While a player aims, show:
   - a ghost ball: a faint outline of the cue ball where it will touch
     the first ball it hits;
   - a contact dot on that object ball;
   - two short lines from the contact point, a few ball-widths long: the
     object ball's direction, and the cue ball's direction afterwards,
     which bends with spin and power.
2. Compute it with our own pool physics from `packages/shared`, run in the
   browser on the shot being lined up, so it always matches what happens.
3. The ghost ball turns red when the first ball hit would be a foul.
4. Everyone sees it, not just the shooter. Share the shooter's live aim,
   power and spin with the other players (throttled, display only; the
   server still decides the shot), and show the guide while CPUs line up
   their shots too.
5. It updates live as aim, power and spin change, in both the first-person
   and overhead views, and hides when the shot is taken.

Don't: draw lines to the pockets, rail bounces, second collisions, or
anything past the first contact. Don't add a setting to turn it off yet.

Done when: unit tests check the ghost ball's position and both
directions against the physics for straight, cut, draw and follow shots,
a two-browser Playwright test shows a watcher seeing the shooter's guide,
and the screenshots show the guide, desktop and narrow.

Later, not now: a room setting to turn the aim guide off.

### 2026-12-21: single player, pool CPU and debug for every game

Why: pool and air hockey are playable, but pool can't be played alone,
only blackjack has debug rooms, and solo play is hidden in the room flow.
The owner wants every game playable alone and debuggable.

Priority: top, before everything else in TASKS.md, including the two
entries below.

1. **Pool CPU**, one medium difficulty, for 8-ball and 9-ball. It handles
   the break and ball in hand. It picks a sensible legal shot, aims with
   deliberate noise, varies power, sometimes uses spin, and pauses to
   think like the blackjack CPUs. Build difficulty as noise settings, as
   MISSION.md says.
2. **Debug for pool and air hockey**, matching blackjack: one-click
   private debug rooms with CPUs seated and the game started, all-CPU
   auto-play with a speed option, the copy-invite button and the same
   isolation rules. Presets:
   - pool: the break, ball in hand, one ball left before the 8 or 9, a
     shot on the 8;
   - air hockey: 6–6, a face-off, the puck in your half.
3. **`/debug` is hidden and full screen.** It's reachable only by typing
   `/debug`; the home page never links to it. It uses the home page's
   full-screen 3D menu style.
4. **First-class single player.** The home page's first choice is "Single
   player" or "Multiplayer".
   - Single player: pick a game, the number of CPUs (blackjack 0–6, pool
     1–5, air hockey 1) and the game settings, then play right away. It's
     a private server room with no lobby, invite or debug tools.
   - Multiplayer keeps today's create, join and room browser flow.

Don't: add client-side game logic for single player, or add easy and hard
CPUs yet.

Done when: Playwright plays a single-player game of each game against
CPUs to the end, an all-CPU pool game reaches a winner, every debug preset
loads, and the home page has no link to `/debug`.

### 2026-12-21: the games play better

Why: the owner play-tested all three games.

Priority: after "single player, pool CPU and debug", before "look and
playgrounds".

1. **Blackjack CPUs play to win.** This is a race for first place, not a
   casino, but CPUs currently bet fixed small amounts (4–19), so a human
   who gets an early lead coasts.
   - Behind: bet more as the gap to the leader grows and as hands run out.
     On the last hand, bet what's needed to catch the leader, up to 100.
   - Leading: personality decides. Cautious protects the lead with small
     bets or by matching a chaser; Bold keeps betting somewhat bigger.
     Never comically reckless.
   - Personality sets aggressiveness, with some randomness.
   - Done when: unit tests cover trailing, leading and last-hand bets for
     each personality, and a scripted game shows CPUs raising their bets
     when a human builds a lead.
2. **A scoreboard in every game**: a persistent, compact HUD panel
   alongside the information on the table.
   - Blackjack: placement, name, chips and current bet. Rows slide when
     the order changes.
   - Pool: each player's group or target ball, pocketed balls and whose
     turn it is.
   - Air hockey: the score.
3. **Pool:**
   - Close the table: full rails and pocket housings, with no gaps at the
     corners.
   - Every control works in the scene. Grab the cue, pull back to set
     power and release to shoot. Drag a spin dot on the cue ball to set
     spin. Drag the cue ball to place it, with a live preview. The HUD
     and keyboard stay as a backup.
   - Show the spin. The physics already simulates it, but every ball is
     drawn at one fixed angle. Add each ball's spin to the shot playback
     and rotate the balls to match. Don't fake it.
   - A fixed light, and shadows that never move with the camera.
   - After the balls stop, hold a beat and show the result (pocketed or
     foul) before the next turn. Moves between the overhead and aiming
     views are smooth camera flights, never cuts.
4. **Air hockey:**
   - Add puck friction so a drifting puck slows noticeably, and lower the
     top speed (now 8.5 m/s with no friction). Keep it lively. Unit-test
     the slowdown.
   - First-person (the default) or overhead view. Each player can switch
     at any time, with a smooth camera move.

Done when: the tests above pass, and the screenshots are updated for each
game, desktop and narrow.

### 2026-12-21: look and playgrounds

Why: the owner wants physical pieces, nicer tables and a home page that
sells all three games.

Priority: after "the games play better".

1. **Physical blackjack pieces.**
   - The deck is a stack of individual card models, not a box, and the
     discard pile is a real pile.
   - Cards travel one by one from the deck to hands to the discard pile.
   - Chip stacks are individual chips, and chips move one by one when
     they're bet, paid or collected.
2. **Better tables.** A larger blackjack table with more room between
   seats, a richer design (suit symbols, printed betting spots, trim), and
   higher model quality across all three games.
3. **A home page for all the games.** Present Tabletop Arcade as a
   collection, not a blackjack site.
   - A large "Play" game picker shows all three games.
   - The backdrop shows only the selected game's table. Switching games
     flies the camera to the new table.
   - The page's colors may follow the selected game.
4. **Playgrounds for every game.** Each home backdrop is a client-side
   playground:
   - blackjack: a real deck to deal and flip, and individual chips to
     stack and knock over;
   - pool: balls to rack, toss and knock around with the cue;
   - air hockey: a mallet and puck to push around.
5. **Physics library for visuals.** Rapier (`@react-three/rapier`) or
   similar is allowed for the playgrounds and for visual effects and
   animations in games. Game outcomes always come from our own engine in
   `packages/shared`; visual physics never decides a result.

Done when: screenshots of each home playground and the new blackjack
table, desktop and narrow.

## Earlier

Done. Their standing rules (HUD controls stay accessible HTML, pacing,
sound licensing, auto-stand off by default, bets in steps of 1) still apply
unless a newer entry says otherwise.

### 2026-12-20: bets in steps of 1

Low to mid priority, alongside auto-stand. Replaces the bet rule in
`MISSION.md`.

- Bets go from 1 to 100 in steps of 1.
- A blackjack pays 3:2, rounded up to a whole chip: a 5-chip bet wins 8,
  and a 7-chip bet wins 11. Regular wins, doubles and splits still pay
  1:1, so nothing else changes.
- Update the bet controls, add a 1-chip piece to the chips on the table,
  and update CPU betting and the rules tests, including blackjacks on odd
  bets.

### 2026-12-20: auto-stand is an optional room setting

Low to mid priority: after CPU pacing and sound, before other polish.
This replaces the turn timer rule in `MISSION.md`.

- Auto-stand becomes a blackjack room setting, off by default. When it's
  off, the game waits on a player's turn until they act, and no countdown
  is shown.
- The host can turn it on in the room settings. When it's on, it works as
  it does today: a 30-second countdown, then the player stands.
- A player who disconnects and whose seat expires is still handled as
  today, so a game never hangs on someone who has left.

### 2026-12-20: CPU pacing and sound effects

Do these next, before the remaining tasks: pacing first, then sound.

1. **CPU pacing.** CPU turns go by too fast to follow, though the
   animations themselves are fine. Space actions out so each one can be
   seen and understood. That's quicker than real people, but never a blur.
   - Each CPU decision (bet, hit, stand, double, split) comes after a short
     thinking pause of about 0.7 to 1.5 seconds, varied a little per CPU.
     The table shows whose turn it is meanwhile.
   - Add a short beat between seats, after the deal, before the dealer
     reveals the hole card, before payouts, and after a bust or blackjack.
   - Results stay on the table for about 2 seconds before the round
     clears.
   Pace this on the server so every client sees the same rhythm, and never
   start an animation before the previous one has finished. Debug all-CPU
   auto-play gets a speed option (normal or fast). The test setting for
   animations also shortens these pauses.
2. **Sound effects for everything, no music.** Every action and event a
   player sees has a fitting sound: shuffling, cards sliding from the shoe,
   flips, chips placed, stacked and paid out, hit, stand, double, split,
   bust, blackjack, win, loss, push, your turn, the timer running low, game
   over, and button clicks. Sounds follow game events and line up with
   what's on screen.
   - Use free-to-use recorded sound effects. Prefer CC0; CC-BY is fine with
     credit. Nothing marked non-commercial, personal use only or no
     redistribution, and nothing taken from commercial games. Trim,
     normalize and compress them into small files.
   - Commit the sound files and list each one's source, author and license
     in `docs/sound-credits.md`. Keep the total to a few MB.
   - The HUD has a mute toggle and a volume control, remembered in the
     browser.
   - Start audio after the player's first click, as browsers require.
   - Tests run with sound off, and the game works normally when audio is
     unavailable.

### 2026-12-20: real hands, a shoe, and animate everything

Part of the whole-table work in "game state lives on the table". Build
these in from the start, not as a later polish pass.

1. **Hands look like real blackjack hands.** Cards overlap in a slight
   fan, each new card offset so the corner rank and suit of every card
   stays visible, grouped at the seat's spot. Split hands are separate
   groups side by side. The dealer's hand uses the same layout. Cards sit
   slightly raised with soft shadows, not flat decals.
2. **Physical table pieces.** A dealing shoe at the dealer that every
   card comes out of, a discard tray, a dealer chip tray, and chip stacks
   in a few colors by value. Use an original card-back design.
3. **Animate every change.** Every card is dealt from the shoe to its
   spot, in dealing order. Animate:
   - flipping, including the dealer's hole card;
   - hit, stand and bust cues;
   - double: an extra card turned sideways and the bet doubling in chips;
   - split: cards sliding apart, with a matching bet placed;
   - blackjack;
   - bets moving from the stack to the betting spot;
   - payouts sliding from the dealer tray to winners;
   - losing bets collected;
   - cards swept to the discard tray at the end of each round.
4. **Pacing.** Animations play in order on every client and stay short
   and readable, under a second each. Queue them so fast CPU turns never
   skip one. A player who joins or refreshes mid-hand sees the current
   state at once, without a replay. Respect `prefers-reduced-motion`.
5. **Tests stay fast.** Add a test or debug setting that shortens
   animations, so Playwright doesn't wait on them, and keep the screenshots
   current.

### 2026-12-20: game state lives on the table

Amends "full-screen game view". Do this next, before the remaining HUD
and home-backdrop tasks.

1. **Whole table first.** Do step 3 now: the dealer and every seat,
   humans and CPUs, placed around the table. Each seat shows its name,
   cards and a physical chip stack. Your camera sits at your own seat in a
   first-person view from which you can see everyone. Animate dealing and
   flips.
2. **Show game state in the scene, not in a panel.** At each seat:
   the chip count beside the stack, the current bet as physical chips in
   the betting spot, the hand total, and the result (win, loss, push,
   blackjack, bust). The dealer's total sits at the dealer area. Highlight
   whose turn it is at the table. Show the final standings on the table
   when the game ends.
3. **Keep the HUD small.** It holds only your own controls (bet amount,
   deal, hit, stand, double, split), the turn timer, the hand count and the
   menus. Don't repeat per-seat information in a side panel. Keep an
   accessible text version of the table state (visually hidden or
   collapsible) for screen readers and Playwright.

Labels in the scene face the camera and stay readable from your seat,
including on narrow screens.

### 2026-12-20: full-screen game view

Games must feel like video games, not web pages with a 3D picture. This is
the top priority now, ahead of the remaining tasks; the interactive home
table from "demo first" becomes step 2 below. Split and reorder TASKS.md to
match, and apply the same layout to every later game.

1. **Room view, full screen.** Once you're in a room, the 3D scene fills the
   whole window: no page header, side columns or page scrolling. All game UI
   is a HUD over the scene: chips, bet, hand totals, whose turn it is, the
   turn timer, action buttons and final standings. Host settings, the
   waiting room and debug tools become overlay panels on the table.
2. **Home page backdrop.** The interactive home table (see "demo first")
   fills the home page behind the menus. Nickname, create, join and the room
   browser stay ordinary web UI, shown as panels over the table.
3. **The whole table in 3D.** Every seat with its name, cards and chip
   stack, plus the dealer, with dealing and flipping animations, seen from a
   camera at your seat.
4. **Act in the scene.** Where it feels natural, click chips to bet and the
   table or your cards to hit. Every scene action also has a HUD button and
   a keyboard shortcut.

Rules for all four steps:
- Keep the game playable after every turn; land each step in small
  commits.
- HUD controls stay real, accessible DOM elements, so Playwright can still
  drive the game.
- Update the screenshots in `docs/screenshots/` at the end of each step,
  desktop and narrow; the owner reviews them and may steer again.

### 2026-12-20: demo first

Priorities, in this order. They come before the remaining Foundation and
Blackjack tasks; split and reorder TASKS.md to match.

1. **Playable blackjack slice, as soon as possible.** Cut rooms to the
   minimum needed (nickname, create, join by link, add CPUs, start). Then a
   complete game on a basic 3D table: bet, hit, stand, double, dealer play,
   payouts, the chosen number of hands and final standings. Rough is fine.
   Finish the rest of rooms (public browser, codes, host handover, rejoin)
   and the blackjack polish afterwards.
2. **Solo with CPUs.** The host can start a game alone with any number of
   CPUs, including none. (Superseded on 2026-12-21: single player is now
   a first-class mode.)
3. **`/debug`, public and safe.** A page listing the games; one click
   creates a private debug room (never in the room browser, can't affect
   other rooms) with CPUs seated and the game started. Inside debug rooms
   only: preset scenarios (for example a split hand, dealer blackjack, last
   hand), an all-CPU auto-play option, and a "copy link for another player"
   button. Nothing under /debug may read or change non-debug rooms.
4. **Interactive home table.** Orbit the camera within limits, click cards
   to flip them, drag cards and chips with a little momentum, kept on the
   table. Client-side only.

Later, not now: a full debug panel and console, and debug tools in real
games, only in a dev environment or behind a login.

### Before 2026-12-20

- Build in the order in `MISSION.md`: blackjack first.
