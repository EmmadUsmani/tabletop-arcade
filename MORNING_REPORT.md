# Status report

Updated 2026-12-21 after turn 30.

## Pool

The shared physics engine advances at 120 Hz and resolves ball collisions,
cushion rebounds and all six pockets in impact order. Balls slide before
rolling to rest. Cue offset controls draw, follow and side spin, which
changes the cushion rebound. A full-rack replay matched across Bun and
Node, and 192 seeded shots settled without overlaps or escapes.

Pool rules and the in-room shot view are still pending. Next is 8-ball and
9-ball rules, including fouls and ball-in-hand.

## Blackjack table

Seat names, balances, dealer totals and hand results stay near their
table positions. Labels move when the view or table state changes to
avoid covering each other and the room controls. Short landscape views
put the controls in a compact row. The **(you)** marker stays visible
with long nicknames, and **Table text** shows the full names and hands.

[Desktop table](docs/screenshots/blackjack-full-table.png) ·
[Narrow guest at a full table](docs/screenshots/blackjack-full-table-guest-narrow.png) ·
[Landscape guest controls](docs/screenshots/blackjack-full-table-guest-landscape.png) ·
[Four split hands from a guest seat](docs/screenshots/blackjack-split-guest-narrow.png)

## Playing with friends

Two humans and two CPUs can finish a five-hand game through a refresh
and reconnect. If the active host leaves, the guest can finish the hand
and start the next one. Bets use whole chips from 1 to 100. Room settings
include optional auto-stand, and the Sound menu remembers mute and volume.

[Desktop standings](docs/screenshots/blackjack-standings.png) ·
[Narrow standings](docs/screenshots/blackjack-standings-narrow.png)
