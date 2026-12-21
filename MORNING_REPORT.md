# Status report

Updated 2026-12-21 after turn 25.

## Available now

In regular blackjack rooms, **Split** appears when your active two-card
hand has matching card values. Each split places a matching wager and
deals a card to each hand. You can split up to three times for four hands
and double on a split hand. CPUs split aces and eights. The table shows each
hand separately and staggers the totals when space is tight.

[Desktop with a split pair](docs/screenshots/blackjack-split.png) ·
[Four hands on a narrow screen](docs/screenshots/blackjack-split-narrow.png)

Blackjack accepts any whole-chip wager from 1 to 100. Ivory pieces
represent one chip. A blackjack on a 5-chip bet wins 8 chips, and a
blackjack on a 7-chip bet wins 11. Both also return the original stake.

[One-chip wager](docs/screenshots/blackjack-scene-bet-narrow.png)

Rooms wait for each player to act by default. Hosts can enable **Auto-stand
after 30 seconds** before starting a game. Everyone sees the same countdown,
and refreshing keeps the deadline. Play advances when an absent seat expires.

[Room settings](docs/screenshots/blackjack-room-settings-narrow.png) ·
[Countdown on a narrow screen](docs/screenshots/blackjack-debug-auto-stand-narrow.png)

**Sound** controls mute and volume for recorded table effects. The browser
remembers both choices. CPU turns pause briefly, and results hold for about
two seconds. Click your chip stack to bet or your cards to hit.

[Sound controls](docs/screenshots/blackjack-sound.png) · [Recording credits](docs/sound-credits.md)

## Next

Add CPU personalities and human-like mistakes, then verify a full game
with two humans and CPUs, including mid-game rejoin and host handover.
Labels can still crowd together on narrow five-seat tables.
