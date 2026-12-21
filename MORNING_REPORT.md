# Status report

Updated 2026-12-21 after turn 15.

## Available now

On the home page, drag the felt to orbit the table, click a card to flip
it, or drag a card, chip, or chip stack. A quick release gives the piece
a short slide, and the rail keeps it on the felt. Each browser has its
own table, and the preview resets when you return from a room.

[Desktop home](docs/screenshots/landing-desktop.png) ·
[Narrow home](docs/screenshots/landing-narrow.png) ·
[Flipped card and moved chip](docs/screenshots/landing-table-interaction.png)

Regular blackjack supports 5, 10, 15 or 20 hands, up to six CPUs, and
invites by link or code. Refreshing restores your seat and bet.

Open **Debug games** to start a private five-hand blackjack room with
three CPUs. Turn on **All-CPU auto-play** to watch, or choose a preset
for a pair of eights, dealer blackjack, or the final hand. Use **Copy
link** to invite a second player into a started room.

[Debug blackjack](docs/screenshots/blackjack-debug.png) ·
[Debug invite](docs/screenshots/blackjack-debug-invite.png)

## Verification

Type checking, lint, formatting, the production build, 73 Vitest tests,
and 20 Chromium tests passed. The live service passed `/healthz` and a
Chromium smoke test for the home and debug pages. The existing Vite
bundle-size warning remains.

## Next

Make the room scene fill the window and move the waiting room, host
settings and debug tools into overlays. Move the active blackjack
controls into a HUD, then use the interactive table as the home backdrop.
