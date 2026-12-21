# Status report

Updated 2026-12-21 after turn 35.

## Air hockey

Two humans can play to seven in public or private rooms. Each player
looks down the rink from behind their own goal. Click the rink or use
**Lock mouse** to move the mallet with the mouse. Click again to push
and press Escape to release. Use arrow keys and Space on the focused
rink or drag and tap **Push shot** on a touch screen.

The server simulates the match at 60 Hz and pauses during reconnect.
A player who stays wins if the other leaves or their seat expires.

[Desktop rink](docs/screenshots/air-hockey-desktop.png) ·
[Narrow rink](docs/screenshots/air-hockey-narrow.png)

## Pool

Two players play 8-ball and three to six play 9-ball. Every seat watches
the same server-recorded shot. A refresh resumes playback in progress,
and reduced motion shows the resting positions immediately.

[Desktop playback](docs/screenshots/pool-shot-desktop.png) ·
[Narrow playback](docs/screenshots/pool-shot-narrow.png) ·
[Controls and rules](docs/pool-rules.md)

## Blackjack

The full table shows hands, balances, bets and results from each seat.
Blackjack supports splits, whole-chip bets, optional auto-stand and saved
audio settings. A five-hand browser test covers two humans and two CPUs.

[Desktop table](docs/screenshots/blackjack-full-table.png) ·
[Narrow guest view](docs/screenshots/blackjack-full-table-guest-narrow.png)

## Next

Add an Air hockey CPU opponent and cover solo matches in Playwright.
