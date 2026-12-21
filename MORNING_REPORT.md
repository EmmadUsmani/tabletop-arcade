# Status report

Updated 2026-12-21 after turn 19.

## Available now

Blackjack plays wagers, deals, player actions and dealer play in order on
the 3D table. Split cards slide apart before their new cards arrive. A
double adds chips to the wager and deals the last card sideways. Winners
receive chips from the dealer tray, losing bets move to the tray, and the
cards sweep into the discard tray after settlement.

[Split and double on desktop](docs/screenshots/blackjack-double.png) ·
[Split and double on a narrow screen](docs/screenshots/blackjack-double-narrow.png) ·
[Seven-seat table](docs/screenshots/blackjack-full-table.png)

Joining or refreshing shows the current table immediately. The scene
respects reduced motion, and **Table text** shows the live hands and
totals. The HUD keeps the 30-second auto-stand timer through refresh.
Use `/debug?table-motion=fast` to shorten playback in debug rooms.

Two Chromium browser contexts saw the same animation sequence from split
and double through CPU turns and settlement. The refreshed player saw
the current hand immediately. Desktop and narrow screenshots capture the
completed standings after playback.

## Next

Make the interactive home table the full-screen backdrop for nickname,
create, join and public room menus. Then add scene actions with HUD and
keyboard equivalents.
