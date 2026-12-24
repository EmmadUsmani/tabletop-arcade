# Tabletop Arcade • Night shift

[Home](after/home.png) · [Pool](after/Pool.png) · [Cue view](after/cue.png) · [Blackjack](after/dealt.png) · [Air hockey](after/hockey-live.png) · [Overhead](after/overhead.png)

A late-night billiard club, photographed from two distances. At the door, lacquer, embossed rings and card stock fill the screen. Once seated, the camera moves back far enough to read angles, follow the other players and make the next move. The orange edge on the room name, the three-piece table mark and the condensed lettering carry across both distances.

## Try this

1. Choose Pool and **Quick play**. Click an object ball to line up, or hold on the target, pull down and release. Use **V** to get behind the cue. After the break the camera tracks the first collision.
2. Choose Blackjack. Tap a denomination to commit it immediately or enter an exact stake. Hit with your cards or use the action strip. The quick game lasts five hands against two CPUs.
3. In Air hockey the player defends the left goal on desktop. Move the mouse over your half and click to push. **Lock mouse** changes to relative movement. The overhead view keeps your goal below you.
4. For friends, select a game, **Host room**, enter a nickname and room name, and choose private. Send **Copy link** or the five-character code. The host can mix CPUs and guests where seats permit. **Join room** goes directly to code entry and the public list.

## Why this direction

- The starting game layered forms over a miniature practice table and put most game actions at lower left. The camera worked well for looking along a cue, less well for seeing the rest of the rack. The new order is game, then action. CPU play takes one click. Tuning and room administration have separate entry points. Controls sit along the bottom, with scores above the playfield.
- A walkable miniature arcade would have sold the space but made players travel between games. A televised sports desk would have made spectatorship strong but kept hands and materials small. Macro equipment studies give each game a distinct silhouette while keeping the route to play short.
- I reversed the mode-first menu and free-form home playgrounds in STEERING. The portraits respond to the pointer and arrow keys. The actual games serve as practice. I also moved away from the earlier avoidance of simulator imagery, while keeping chips as points.
- I changed the mandatory first-person pool shot and planning-only overhead rule. The whole table is now a shooting surface. I changed the hockey end camera and automatic pointer capture to give the rink more horizontal space and make the first stroke possible without browser capture. Blackjack uses a steeper view, larger printed hands and one-click bets. The existing server still decides all game outcomes.

## Construction

- **Light and room.** Club.tsx computes a floating-point spherical light field with rectangular strips and repeating wall reflections. The room itself uses four physical walls with framed panels, globes, upholstered booths, turned pedestal tables and lamps. The little brass lamps share a single revolved profile. Radial gradients pick out the tabletops and the plaster behind the wall lights. Seeded board seams, grain and edge shading are drawn locally. Contact gradients soften the shadows under moving pieces.
- **Pool.** The numbered balls use procedurally printed spherical maps, a second clear coat and rotation from the physics playback. The felt uses a tiled fiber and bump map. The shaped rail, cushion jaws, pocket liners, brass trim and diamond sights surround the same collision geometry as the original game. Two pools of light run along the long axis.
- **Blackjack.** An elliptical padded rail with piping surrounds noisy dyed felt. The shoe, discard pile, chip trays, flights and flips build on the earlier models. Every card has a rounded body, two index corners, and suit pips or a framed court symbol. Hands spread to expose the printed ranks.
- **Hockey.** Revolving a custom profile makes the flared mallet, narrowed grip and rolled cap. Concentric inserts, a dark foot, puck ridges, screws, light strips, colored end lights, printed creases and a perforation grid give scale. A ray through the camera maps the mouse onto the rink. CPU games begin with three seconds to get ready.
- No imported visual assets. [Font credits](../credits.md) and [existing recorded effects](../sound-credits.md) are separate. No new audio was added.

## Review and limits

I compared the existing screens with several rounds of real 1440 × 900 captures. The first rail camera clipped the near pockets, the blackjack names covered card corners and the hockey deck looked blank. I widened the pool lens, moved the cards inward, enlarged the printing and added the rink markings. The next review exposed intersecting side tables, harsh wood grain and a CPU opening during shader compilation. I separated the tables, reduced the grain contrast and added the opening delay. An overhead goal test then caught a scoreboard covering the end lights, so I left more space at each end.

Desktop is the target. The smallest layouts, long names and crowded split hands still need more attention. The venues share a repeated booth assembly. Moving pieces use approximate contact shadows and the reflection field does not track nearby balls. Pool keeps its guide and hockey keeps the existing CPU strength. I did not implement the separate difficulty and room-wide guide switches proposed in STEERING. Performance on the target Apple laptop has not been measured. Pixel ratio is capped and pool and blackjack redraw on demand.

The [screenshots](after/) are checked in. Four local WebM captures in `video/` show selection, the break, a rally and dealing. They are intentionally excluded from Git.

## Verification

The built game was played in headless Chrome with a 1440 × 900 viewport. A second browser context joined by invitation in all three games. In short samples of 90 animation callbacks after warm-up, the build VM averaged 60 fps on the menu, 60 on the rink and 61 in pool playback. The 95th percentile callback interval was about 17 ms. These are browser timings, not guaranteed GPU throughput. The initial resource transfer was about 1.45 MB.

The new tests cover each quick launch, navigation by arrow keys, private invitation play in all three games and CPU face-off timing. I replaced tests for the removed practice playgrounds, changed scene hit positions with the new projection, and updated the pool view, rail, cursor and shot assertions. The full rules and physics suite still runs with `bun run test`.
