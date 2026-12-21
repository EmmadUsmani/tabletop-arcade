# STEERING

The owner's running instructions. The build agent reads this before every
turn and must not edit it. Newer entries win over older ones and over
`MISSION.md`.

## Current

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
