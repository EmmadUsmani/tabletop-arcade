# Status report

Updated 2026-12-21 after turn 22.

## Available now

Blackjack plays recorded sounds for shuffling, dealing, flipping, wagers,
actions, payouts and results. The HUD calls out the active player's turn,
warns at five seconds and plays a cue when standings appear. Sound starts
after the first interaction. Open **Sound** to mute the table or set its
volume. Your browser remembers both choices.

[Desktop sound controls](docs/screenshots/blackjack-sound.png) ·
[Narrow sound controls](docs/screenshots/blackjack-sound-narrow.png) ·
[Recording credits](docs/sound-credits.md)

CPU seats pause before decisions. The server paces the deal, dealer reveal
and payouts for everyone in the room, and holds results for about two
seconds before clearing. Debug hosts can choose Normal or Fast auto-play.
Players can wager using their chip stack and hit using their cards, with
matching HUD buttons and keyboard shortcuts.

[Results on desktop](docs/screenshots/blackjack-results-hold.png) ·
[Results on a narrow screen](docs/screenshots/blackjack-results-hold-narrow.png)

## Next

Make auto-stand a host setting that defaults to off. Then add one-chip bet
increments and round blackjack winnings up before enabling split in regular
rooms. Labels can still crowd together on narrow five-seat tables.
