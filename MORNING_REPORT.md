# Status report

Updated 2026-12-21 after turn 17.

## Available now

Blackjack games show the dealer and up to seven seats from the player's
side of the table. Cards are fanned into hands, including separate split
hands. Each seat shows chips, bets, totals and results. The active seat
lights up and final standings appear on the felt.

[Seven seats on desktop](docs/screenshots/blackjack-full-table.png) ·
[Seven seats on a narrow screen](docs/screenshots/blackjack-full-table-narrow.png) ·
[Final standings](docs/screenshots/blackjack-standings.png)

Betting and hand actions stay in the HUD. Players get 30 seconds for
each decision. The server stands on expiry and keeps the same deadline
through a refresh. **Table text** reveals the accessible table view,
which is shown automatically if WebGL is unavailable.

The shoe deals cards in opening order and the dealer's hole card flips
on reveal. The table supports the reduced-motion preference. Open
**Debug games** for private rooms, presets and all-CPU auto-play.

## Verification

Type checking, lint, formatting, the production build, 74 unit tests
and all 23 Chromium tests passed. The restarted service passed
`/healthz` and regular and debug room smoke checks. Vite emitted its
existing bundle-size warning.

## Next

Finish the ordered table animations for action cues, splits and
doubles, moving bets and payouts, and clearing cards to the discard tray.
Then make the interactive home table the full-screen menu backdrop.
