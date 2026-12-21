# Status report

Updated 2026-12-21 after turn 19.

## Available now

The interactive table fills the home page behind the nickname, create,
join and public room menus. On narrow screens, the menu scrolls over the
table while the cards and chips remain accessible above it.

[Home on desktop](docs/screenshots/landing-desktop.png) ·
[Home on a narrow screen](docs/screenshots/landing-narrow.png)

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

Add scene actions such as clicking chips to bet and clicking cards to
hit, with HUD buttons and keyboard shortcuts for each action.
