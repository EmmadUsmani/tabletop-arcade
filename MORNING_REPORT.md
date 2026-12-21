# Status report

Updated 2026-12-21 after turn 21.

## Available now

Blackjack CPUs pause to think before each wager and play. The table
highlights the active seat. The server spaces the deal, seat changes,
dealer reveal and payouts so everyone in the room follows the same order
and pace. Results stay on the felt for about two seconds before the cards
are swept away. The host can then start the next hand.

[Results on desktop](docs/screenshots/blackjack-results-hold.png) ·
[Results on a narrow screen](docs/screenshots/blackjack-results-hold-narrow.png) ·
[Debug auto-play](docs/screenshots/blackjack-debug-autoplay.png)

Debug hosts can choose Normal or Fast under **Debug tools** for all-CPU
auto-play. Players can wager from their own chip stack and hit from their
active cards. The HUD buttons and **Alt+Shift+B** and **Alt+Shift+H**
shortcuts remain available. **Table text** shows the live hands and totals.

[Bet from the table](docs/screenshots/blackjack-scene-bet.png) ·
[Hit from a narrow screen](docs/screenshots/blackjack-scene-hit-narrow.png)

## Next

Add recorded sound effects with mute and volume controls, then make
auto-stand a host setting that defaults to off. Regular-room split
follows.
