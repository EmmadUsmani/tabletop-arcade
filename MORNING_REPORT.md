# Status report

Updated 2026-12-21 after turn 41.

Pool now supports medium CPU opponents. The build, static checks, 191 unit
tests and 42 Playwright tests passed. The restarted app passed `/healthz`.
Pool and air hockey debug rooms are next in the owner's queue.

## Pool

Choose **Add CPU** for solo 8-ball or fill seats with any mix of CPUs and
friends for 9-ball. CPUs pause to think, place the cue ball after a foul,
and vary their aim, power and spin. Every browser sees the same shot.

[Desktop CPU setup](docs/screenshots/pool-cpu-setup-desktop.png) ·
[Narrow CPU turn](docs/screenshots/pool-cpu-shot-narrow.png) ·
[Controls and rules](docs/pool-rules.md)

## Air hockey

Play to seven against a friend or choose **Add CPU**. If the puck stalls in a
back corner for 1.5 seconds, a center face-off resumes play at the same score.

Click the rink to lock the mouse and click again to push. Use arrow keys
and Space or drag and tap **Push shot** on a touch screen.

[CPU setup](docs/screenshots/air-hockey-cpu-room.png) ·
[Solo on a narrow screen](docs/screenshots/air-hockey-cpu-narrow.png) ·
[Desktop face-off](docs/screenshots/air-hockey-face-off-desktop.png) ·
[Narrow face-off](docs/screenshots/air-hockey-face-off-narrow.png)

## Blackjack

The full table shows hands, balances, bets and results from each seat.
Blackjack supports splits, whole-chip bets, optional auto-stand and saved
audio settings. A five-hand browser test covers two humans and two CPUs.

[Desktop table](docs/screenshots/blackjack-full-table.png) ·
[Narrow guest view](docs/screenshots/blackjack-full-table-guest-narrow.png)
