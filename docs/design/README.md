# Lucky Cats

A floating arcade at a summer lantern festival. Three toy cats run three boats. Walk up to the calico for cards, the bespectacled black cat for pool, or the tabby in a headband for hockey. Each one also watches over the live game.

[Festival](after/festival.png) · [Setup](after/setup.png) · [Host](after/host.png) · [Join](after/join.png) · [Waiting](after/waiting.png) · [Debug](after/debug.png)

## First visit

Choose a cat or its sign. **Single player** opens by default. Leave your name blank for Me. For friends, choose **Host room**, give yourself a nickname, then **Copy link**. Guests can also use **Join room** on the river to enter a code or browse public rooms.

| Game | Try this |
| --- | --- |
| [Blackjack](after/blackjack.png) | A chip button commits that exact bet immediately. For odd amounts, enter a number and use Place bet. In a [live hand](after/deal.png), press H, S, D or P for hit, stand, double or split. |
| [Pool](after/pool.png) | Press over the intended contact line, drag back along it and release. The arc around the cue ball measures power. A click alone aims. V moves down to the cue. Watch the [break](after/break.png) from ball height. |
| [Air hockey](after/air-hockey.png) | The [opening count](after/face-off.png) gives both players time to find the left goal. Move the mouse over the left half to steer. Click to lunge. V raises the camera. Arrows and Space also work. |

## Decisions

I played the original through its 68 browser scenarios. The first-person pool view made it hard to plan the next ball. The distant blackjack seats left little room for the cards. Hockey made players acquire the mouse before they could defend. The same corner panels framed almost every task.

I considered a clockwork observatory with nested brass mechanisms, and an orbital freight terminal where each game arrived in a different capsule. Both made machinery the star. The festival let the hosts link the game selection, invitation and actual play. The contrasting costumes and props let you identify each boat without reading.

Earlier choices in MISSION and STEERING that changed here include the following.

- Game comes before mode. All three miniatures are visible together. Selecting one advances the camera and opens its ticket. The old orbit, toss and free-play sandboxes are retired. Room creation starts private to simplify playing by link.
- Blackjack uses a raised shared view with upright hands at one to three seats. Larger groups use the arc. Chip shortcuts and the action keys join the numeric form, card clicks and table text.
- Pool starts with an oblique whole-table shot that you can play directly. The old aim camera remains on V, and the saved playback preferences still apply. No client-side outcome prediction was added.
- Hockey is a side view with the local player on the left from either seat. The cursor ray meets the actual ice plane. Pointer lock is optional. Normal-speed games start with three seconds of serve time on the server.
- Kept the existing rule engines, CPU strategies, turn timing, reconnect tokens, public listing, debug isolation and licensed blackjack effects. The newer wishlist for pool guide settings, extra sound effects and hockey difficulty was outside this pass.

## How it was made

- **Characters and props** live in [models.ts](../../packages/client/src/models.ts). Deformed ellipsoids carry vertex-coloured fur patches. Tapered ears, muzzle curves, whiskers, rims, bells, fabric bands and paw pads are separate solids. The miniature games use stacked coloured hulls, bevelled boards, tiny chip inlays, pool balls and mallets. Each rigid assembly bakes to a single vertex-coloured geometry.
- **Scenery** lives in [Festival.tsx](../../packages/client/src/Festival.tsx). Repeating tiers build the riverside roofs and lit windows. Branches, flower clusters, lantern ribs, hanging cords, lily pads and blooms occupy real depth. The river shader breaks bands of light into moving strokes. A directional sky shader makes the moon. Computed radial falloff softens the lanterns. The reflections use procedural colour bands.
- **Play surfaces** reuse the game's physical coordinates. The engraved blackjack rosette and pool cloth, cards, ball markings and air-hole pattern are drawn in code. Rail lamps, paw caps, power ring, puck trail and goal confetti use geometry. Hockey celebrations and drifting petals use instancing. All scoring remains authoritative on the server.
- [Type credits](../credits.md) and [recorded sound credits](../sound-credits.md). No generated imagery or imported visual assets.

## Review

The first capture clipped two hosts and put the near rail under the controls. I pulled back both cameras, split the hockey scores around the referee and restricted falling petals to the river menu. A second review moved the blackjack wagers clear of the larger cards and added a contrasting crest to the bare pool cloth. In motion the opening hockey goal could arrive before the player got oriented, so I added the shared countdown. The reduced-motion path suppresses idle motion and uses on-demand frames for the menu, pool and blackjack.

The 1440×900 stills are in [after](after). Three local WebM clips in the ignored video directory show selection through play. They are silent browser captures. The home and pool scenes sampled about 59–61 animation frames per second at that resolution on the build VM. The M2 Pro remains untested. The main and 3D bundles together measure about 370 kB gzipped before fonts and game-specific chunks.

## Rough edges

Desktop is the intended composition. On phones the boats shrink, crowded rooms can have tight labels and the control trays take up much of the view. Fast camera changes can expose the sparse far side of the river. The first transition into a game still remounts a canvas. The results and debug forms retain more of the original UI than the courts.

## Verification and changed tests

The production build, typecheck, Biome and 295 unit tests passed. Across the redesign passes, 40 distinct Playwright cases passed using one headless Chrome at a time. These included a two-context invitation and refresh in every game, private links and codes, host handover, public listings, CPU finishes in all three games, deterministic blackjack splits, payouts, audio, debug scenarios and WebGL fallback. The final nine-case run repeated the three invitation flows and checked the corrected hockey keyboard axis, compact scoreboard and exit destination.

The original end-to-end suite still contains tests tied to the previous design. A blanket run will include those cases. The affected cases are listed below.

- `landing.spec.ts` still describes the old Play panel, orbit, drag and flight. `home-playgrounds.spec.ts` exercises the removed free-play tables.
- `blackjack-controls.spec.ts` uses former seat coordinates. The narrow full-table and waiting-room cases in `rooms.spec.ts` assume the old label and panel positions.
- `pool.spec.ts` contains old first-person defaults, V button wording, pixel samples, drag points and a planning-only overhead view. The 8-ball preset in `debug.spec.ts` locates the previous rails from pixels.
- `air-hockey.spec.ts` includes end-on goal colour bands, bank shots, corner recovery, pointer lock and movement fixtures based on the old axes. Use the updated solo case, camera projection tests and festival invitation cases for the new perspective.

The original browser run and the redesigned runs used a temporary test config with isolated ports. The tracked Playwright configuration is unchanged.
