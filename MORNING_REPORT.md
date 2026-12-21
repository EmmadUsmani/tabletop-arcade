# Status report

Updated 2026-12-21 after turn 38.

All tracked tasks are complete. The latest build passed static checks,
186 unit tests and 40 Playwright tests. The live app passed its health
check after restart and served the tested build.

## Air hockey

Invite a friend or choose **Add CPU** to play to seven from behind your
own goal. The medium CPU reacts with a delay and aims slightly off center.

When the puck barely moves in a back corner for 1.5 seconds, the rink
resets for a center face-off. Both players keep their score.

Click the rink to lock the mouse and click again to push. Use arrow keys
and Space or drag and tap **Push shot** on a touch screen.

[CPU setup](docs/screenshots/air-hockey-cpu-room.png) ·
[Solo on a narrow screen](docs/screenshots/air-hockey-cpu-narrow.png) ·
[Desktop face-off](docs/screenshots/air-hockey-face-off-desktop.png) ·
[Narrow face-off](docs/screenshots/air-hockey-face-off-narrow.png)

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
