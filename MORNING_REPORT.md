# Status report

Updated 2026-12-21 after turn 23.

## Available now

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

Add one-chip wager increments and round blackjack winnings up. Split in
regular rooms comes after that. Labels can still crowd together on narrow
five-seat tables.
