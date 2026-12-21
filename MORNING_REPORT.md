# Status report

Updated 2026-12-21 for turn 57.

- Blackjack deals from a stack of individual face-down cards and sweeps each
  hand into a discard pile that grows card by card. The shoe and discard
  counts follow the game through the next hand, a reshuffle, or a reconnect.
- Bets, returned stakes, winnings and losses move one chip at a time.
  Denominations keep higher balances compact. The server leaves time for
  each chip to land, and reduced-motion browsers show the result immediately.
- The updated screenshots show the discard from the first hand alongside
  the cards and wagers for the next hand.
  [Desktop](docs/screenshots/blackjack-physical-pieces.png) ·
  [Narrow](docs/screenshots/blackjack-physical-pieces-narrow.png)
- Static checks, 270 unit tests, three targeted Playwright tests and the
  full 60-test Playwright suite passed. The live app matches the tested
  build and passes `/healthz`.

The latest owner steering puts the pool cue ball and camera default next.
Give the cue ball one subtle emblem and default new players to Immersive.
Then resume the table models and blackjack seating work.
