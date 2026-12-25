# Lantern Terrace

At sunset, three lucky cats open their games on the veranda of a mountain inn. The gold sky, maple trees and paper lanterns belong to a cartridge game. The lacquer, resin, leather and baize catch the light as if they were objects on your desk.

![The three tables on the terrace](after/terrace.png)

## Try it

- **Pick a cat or its table.** Click once for a private game against a CPU. Left and right choose, Enter plays. Solo settings opens the full setup. Play with friends opens room creation, the public list and code entry. For an unlisted room choose Private, send the link from the waiting room, then start when everyone is seated.
- **Blackjack** has a lower seat view. The five chip buttons place immediate bets. The number field and on-table stack still accept any whole amount from 1 to 100. During your turn the bottom strip brings the active hand and its total up close beside the actions.
- **Pool** starts higher and farther up the cue so the rails, rack and tip stay in view. Press V, click the cloth to set a line, then V to take the shot. Drag the dot on either cue ball to set spin. Hold Space to build power and release to fire. The gauge sweeps back down past its peak. Dragging the cue and the slider controls still work.
- **Air hockey** fills the screen. Sweep the pointer over your end without clicking to steer, then click to push. Lock mouse is optional for relative movement. V lifts you above the rink. The taller default camera gives you a longer path for defending your goal.

## Why here

A sleeper train had a strong moving horizon, but constant lateral motion competed with fine aiming. A seaside boardwalk put a bright reflective plane behind every shot. The inn gave us a quieter stage, a natural frame of posts and eaves, and lights that could plausibly appear on the balls.

I reversed two earlier home decisions. Instead of choosing a mode first and flying between three isolated playgrounds, you arrive at all three tables and can start immediately. The new selection lift, keyboard navigation and CPU shortcut replace free play on the title screen. The game rooms retain the server rules, game timelines, camera preferences, optional auto-stand, reconnect, public and private play, link and code invites and debug paths. Overhead pool is now also an aiming tool. Hockey no longer captures the mouse on first click.

## How it works

- **Stage** — Inn.tsx batches coloured blocks into instanced meshes. Each cat has a stepped muzzle, triangular ears, a patch pattern, separate eye blocks and a bell. The pagoda, village, mountains, hanging lanterns, railing, maple canopy and floor are geometry. A seeded sequence sets the skyline, foliage and floor grain. A shader on a sphere draws the banded sky and sun.
- **Pixels** — a separate camera renders the stage into a nearest-sampled target at one pixel per three CSS pixels. Softness comes from the stepped sky, tonal shading and small colour intervals on distant layers. The stage camera compresses perspective like a theatre set, follows camera elevation and quantizes lateral parallax. It does not rotate through a full panorama. Idle animation steps at ten frames per second. The stage image is cached between changes. Reduced motion freezes leaves and blinking.
- **Light** — Light.tsx computes a floating-point radiance map of warm slatted windows, hot lanterns and cooler ceiling lights. The same map drives the table finishes and ball highlights. Directional light from behind warms the edges. A second cooler light separates the front faces from dark timber. Soft contact decals and the blackjack shadow map ground the pieces.
- **Tables** — I kept and reworked the original parametric table meshes, card and chip stacks, pocket extrusions, rotating balls and animated game pieces. Seeded cloth fibres, dyed falloff, edge occlusion, brass lines and stamped motifs are drawn into canvas textures. The rink adds corner fans, moulded grip rings and a perforated glossy bed. The playing surfaces render separately from the pixel pass, capped at 1.5 device pixels per CSS pixel. The type and controls are HTML. [Credits](../credits.md) and [recordings used for sound](../sound-credits.md).
- **Input** — hockey intersects the cursor ray with the bed and clamps to the legal half. Pool planning intersects the cloth and computes an angle from the cue. The power sweep sends the ordinary shot request on release. Game outcomes remain server-authoritative.

## Gallery

[Solo setup](after/solo.png) · [Room creation](after/rooms.png) · [Joining](after/join.png) · [Waiting room](after/waiting.png) · [Friends](after/friends.png) · [Betting](after/wager.png) · [Hand](after/cards.png) · [Aim](after/aim.png) · [Plan](after/plan.png) · [Break](after/break.png) · [Rally](after/hockey.png) · [Overhead](after/rink.png)

The invite screenshots use a sample code and address for privacy. Local motion clips are in the ignored video directory. The recordings use normal game speed.

## Playtest notes

The original screen put a mode picker over a single floating practice table. In the first terrace test the pool ball was matte against a flat green bed and the cats barely cleared the rails. The second pass changed the lens, added a window reflection rig and grounded the pieces. In the third pass I split spin from shot controls, adjusted the hockey camera to clear the scoreboard and moved the active blackjack hand beside the decision buttons. Reviewing the clips caught the end of the floor in the overhead view and a cue intersecting the back cushion on the break. I extended the stage and lifted the cue butt.

The production build and type, format and lint checks pass. All 295 unit tests passed. The 57 browser cases passed across the full run and targeted reruns in headless Chrome. The old home playground and flyover tests were retired with that flow. The new landing test starts all three games, wagers and shoots. The camera and pointer tests use the new viewpoints and explicit lock button. The moving scene means comparing a still piece of cloth or the goal rails instead of a whole frame.

I checked 1440 × 900 at device scales 1 and 2. A short scale-2 hockey sample delivered 60 browser animation callbacks per second with no interval over 24 ms across 159 intervals on the build machine. This measures browser pacing, not GPU frame time. At scale 2 the canvas was 2160 pixels wide, and the initial page loaded roughly 1.42 MB of encoded resources in the local browser test.

## Limits

The inn is a staged perspective, so you see the same balcony even when shooting in the opposite direction. Reflections describe the light sources, not moving opponents. The focus is desktop. Short windows and full seven-seat games can require scrolling the controls. No direct test on Apple hardware was available.
