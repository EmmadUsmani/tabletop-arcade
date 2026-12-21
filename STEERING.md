# STEERING

The owner's running instructions. The build agent reads this before every
turn and must not edit it. Newer entries win over older ones and over
`MISSION.md`.

## Current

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
   CPUs, including none. No separate single-player mode.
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

### Earlier

- Build in the order in `MISSION.md`: blackjack first.
