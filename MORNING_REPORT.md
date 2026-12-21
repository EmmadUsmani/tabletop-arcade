# Status report

Updated 2026-12-21 after turn 24.

## Available now

Blackjack accepts any whole-chip wager from 1 to 100, and CPUs can bet
odd amounts. Ivory one-chip pieces appear in the dealer tray and in wagers
and payouts. A blackjack on a 5-chip bet wins 8 chips, and a blackjack on
a 7-chip bet wins 11 chips. Both wagers also return the original stake.

[Desktop bet controls](docs/screenshots/blackjack-scene-bet.png) ·
[One-chip wager on a narrow screen](docs/screenshots/blackjack-scene-bet-narrow.png)

Blackjack rooms wait for each player to act by default. Hosts can enable
**Auto-stand after 30 seconds** when creating a room or in **Room settings**
before starting. Everyone sees the same countdown when enabled, and
refreshing keeps the original deadline. Play advances when a disconnected
player's seat expires in either mode. Debug rooms have the same opt-in on
the game picker.

[Desktop room settings](docs/screenshots/blackjack-room.png) ·
[Narrow room settings](docs/screenshots/blackjack-room-settings-narrow.png) ·
[Countdown on a narrow screen](docs/screenshots/blackjack-debug-auto-stand-narrow.png)

Blackjack plays recorded sounds for table actions and results. **Sound**
controls mute and volume, and the browser remembers both choices. The
countdown warning plays at five seconds when auto-stand is enabled.

[Sound controls](docs/screenshots/blackjack-sound.png) ·
[Recording credits](docs/sound-credits.md)

CPU turns include thinking pauses, and results hold for about two seconds.
Players can wager with their chip stack and hit with their cards, with
matching HUD buttons and keyboard shortcuts.

## Next

Enable split in regular rooms, then add CPU personalities and human-like
mistakes. Labels can still crowd together on narrow five-seat tables.
