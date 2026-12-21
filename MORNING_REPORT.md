# Status report

Updated 2026-12-21 after turn 16.

## Available now

Blackjack rooms open on a full-window 3D table. The waiting panel holds
invites, room settings and seats. Start game stays in view while a full
roster scrolls. During play, the bet and action controls stay above the
scrolling hand details. The controls also work without WebGL.

[Desktop waiting room](docs/screenshots/blackjack-room.png) ·
[Narrow waiting room](docs/screenshots/blackjack-room-narrow.png) ·
[Desktop play](docs/screenshots/blackjack-playing.png) ·
[Narrow play](docs/screenshots/blackjack-playing-narrow.png)

Open **Debug games** to start a private five-hand game with three CPUs.
Inside, **Debug tools** opens the presets, all-CPU auto-play, and the
invite link. A guest can use **Share room** to copy the invite.

[Debug tools on a narrow screen](docs/screenshots/blackjack-debug-narrow.png)

On the home page, drag the felt to orbit, click a card to flip it, or
drag cards and chips across the felt. The table resets when you return
from a room.

[Home table](docs/screenshots/landing-table-interaction.png)

## Verification

Type checking, lint, formatting, the build, 73 Vitest tests and 22
Chromium tests passed. The live service passed `/healthz` and regular and
debug room smoke checks. Vite emitted its existing bundle-size warning.

## Next

Build the dedicated blackjack HUD for chips, totals, the active turn,
its timer and final standings. Then make the home table the full-screen
backdrop for room menus.
