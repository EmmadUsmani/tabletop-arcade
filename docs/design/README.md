# After Hours

Start with [the three tables](after/01-arcade.png). Choose **Play CPU** to sit down immediately. The adjacent dial button opens solo settings. For a friend, choose **Host room**, type a nickname and copy the link. The room starts private. A friend can also use **Join a room** and the five-character code.

## What your hands do

| Game | Try this first | What changes on screen |
| --- | --- | --- |
| [Blackjack](after/07-hand.png) | Drag a chip out of the rack and let go. Hover over a card to lift it. Pull down on the felt for a hit or sweep sideways to stand. | A chip commits its face value. Custom bets still accept 1–100. The signal appears at the pointer before release. Return to the start of the gesture to cancel it. Double and split appear when legal. |
| [Pool](after/10-stroke.png) | Press on the apex ball, pull straight down about 150 pixels, then release. | The contact line locks on press. The shaft draws back, a gauge fills by your hand, then the camera drops to catch [the break](after/11-break.png). Tap to set aim without firing. Hold Shift while starting a pull to preserve that aim. |
| [Air hockey](after/12-rally.png) | From the left end, slide the pointer across your half and click to lunge. | Both goals fit across the display. Your mallet tracks a point on the rink, limited by the same speed and reach as the opponent. The shot leaves a short trail. |

In pool, **V** brings you down [behind the cue](after/09-sight.png). Drag sideways, adjust the dot on the ball or use Fine aim & spin. In hockey, **V** rotates to the end-on overhead view. Mouse lock is optional. Each player sees their own end on the left in landscape play.

## Why this direction

In the old build I lost track of the rack while looking for power, turned the cue by accident trying to pull it, and watched a goal go by while figuring out mouse lock. On a two-seat blackjack table I was squinting at corner indices with half the felt empty. I wanted the important distance to be from the pointer to the object.

I considered a walkable room with visible seats and a counter where you could pick up and rotate equipment. The walk made every return trip longer. The counter taught handling in a separate scene that would disappear when a room started. Three simultaneous close-ups get everyone to the actual equipment faster. The full 3D bundles load on entry to play. The entrance uses a roughly 410 KB triptych, local type and CSS.

The room is an evening billiards club with brass, dark timber and suspended lights. Each surface gets its own visual cues. Burgundy felt and warm paper distinguish blackjack, emerald wool and polished resin distinguish pool, and scratched acrylic, lit rails and high-gloss grips distinguish the rink. The venue is a still backdrop. The playable pieces, rails, cameras, card flips, cue and rink are live geometry. Procedural canvas maps supply cloth, grain, reflections, card printing and contact falloff. See [art credits](../credits.md) and [sound credits](../sound-credits.md).

## Decisions revisited

- The earlier mode-first picker and playable home demos gave way to one-click games and per-game hosting. Solo starts as Me against one CPU, with five hands in blackjack. Public rooms and configurable solo play remain available.
- I leaned into a simulator aesthetic for materials and scale. The closer blackjack framing intentionally crops the rail for small games from the front seat. Larger groups and side seats retain the wide view. Scores is a toggle so the ranking can stay open when wanted.
- The pool planning view can take the shot. The first-person requirement made it hard to see nearby pockets. The old 650 ms flight and 500 ms hold became 410 ms and 90 ms. Shared shot deadlines, CPU play, fouls, replays and turn summaries still come from the server.
- Hockey opens side-on across a landscape screen. The opening face-off gives both players three seconds to orient themselves. Automatic pointer lock would defeat the correspondence between pointer and mallet.
- The existing CC0 chip sounds double as impact recordings with pitch and level changes. Pool uses velocity changes in recorded poses and hockey uses consecutive network frames. This is approximate and can miss quiet impacts.

## Review notes

The first raised pool view cut into the corner caps and the power meter covered the rack. I pulled back, moved the meter and projected the pointer at ball height. In the first close card view the total covered lifted cards, so it moved to the side. Reviewing the recordings led to a timed cue follow-through and a numbered hockey count-in. No changes to hand adjudication, scoring or collision rules.

The weakest areas are narrow layouts, dense multiplayer labels, simplified court art and the fixed background during moving shots. The two machines have different GPUs. Headless desktop checks cannot establish performance on the owner's laptop. Aim-guide visibility and CPU difficulty remain fixed as in this checkout. The recordings are silent browser captures in the ignored local video directory.

## Verification

The branch includes 1440 × 900 [screenshots](after/) and a new Playwright suite in [after-hours.spec.ts](../../tests/e2e/after-hours.spec.ts). It exercises quick entry, private links and rejoining each game, including shared bets and a dragged break. The camera and timing assertions were updated alongside their implementations.

Legacy browser cases tied to the removed home playground and mode picker (landing, home-playgrounds and preview-fallback), hard-coded chip coordinates (blackjack-controls), old camera defaults and exposed sliders (pool), automatic mouse lock and end-on movement (air-hockey), and old narrow HUD snapshots (rooms and debug) still need migration. Some navigation selectors have been updated. These files are retained as a record of the earlier interactions.

Build, typecheck, Biome and 295 unit tests passed. Across targeted runs, 21 distinct browser cases passed, including the retests of volume, ranking and reconnection. They covered the six new cases, socket recovery, blackjack motion and sound, split hands, multiplayer blackjack, room sharing, host handover, public listings and settings. I did not run the entire legacy browser suite.

At 1440 × 900, 2.4-second headless samples during play measured roughly 60 browser animation callbacks per second in pool and blackjack and 58 in hockey. Callback frequency is a responsiveness check, not a GPU frame-time measurement. The shared 3D chunk is about 243 KB compressed.
