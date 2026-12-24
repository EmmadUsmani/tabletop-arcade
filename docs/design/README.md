# Lantern Pier

On a clear summer evening the last ferry has gone. Three businesses on the same boardwalk keep their waterfront rooms open for the locals. A calico patrols the pier. A rather more respectable cat in a green visor runs blackjack.

[Walk the pier](after/01-pier.png) · [Place a bet](after/04-bets.png) · [Plan a break](after/08-plan.png) · [Play hockey](after/10-hockey.png)

## Try it

- Click a shop to go directly into a private game. Left and right move focus between shops. Enter opens the focused one. Blackjack starts with two CPUs and five hands. Pool starts with one CPU and an 8-ball rack. Hockey is first to seven.
- **Solo settings** lets you change the game, nickname, opponents and applicable rules. **Next shop** inside solo play leaves that game and starts a fresh one, even if you pick the same shop. It does not save the old game.
- **Multiplayer** opens hosting and the public directory. Pick a game, enter a nickname and room name, and choose visibility. Share the waiting room link or five-character code before starting. **Join by code** goes straight to code entry.
- **Blackjack** has a centered betting rail. Each chip submits its value immediately. The number field and Place bet still handle arbitrary legal amounts. The action rail takes its place when the cards arrive.
- **Pool** starts farther back and higher. Press V, click the cloth to set a line, and press V to return. Drag horizontally or tap left/right for fine adjustments. Shift increases the step. Up/down trims power. Pull and release the cue, press Space or use Shoot. Sliders remain available for exact adjustments.
- **Hockey** follows the pointer over the rink. Click to push. The lock button still offers relative movement. Arrows and Space work from the game, and V lifts the camera.

## How the picture works

The shop colors continue inside as plum felt, jade cloth and an ice-blue rink. The fixed background holds the bay still while the camera tracks fast pieces. Plan views dissolve to the deck. The sunset and the two lanterns have counterparts in the 3D lighting. A small procedural reflection map puts blue openings, warm vertical lamps and pale ceiling strips into the lacquer, resin and metal. The light stays in table coordinates during replays.

The two background plates are original ImageGen illustrations art-directed around the same coastline and sight lines. The calico, glints and stars use an integer 480 × 300 canvas at ten updates per second. The dealer is a hand-drawn grid SVG. Jersey 10 carries display type, with IBM Plex Mono for fine detail. No full-screen pixel filter touches the cards or aim guides.

The existing Three.js models, physics, server and rules are the foundation. New work includes cloth grain and cushion shading, chip controls, a wider card fan and larger indices, softer ball contact shadows, turned mallet profiles, a perforated wave-patterned rink, new framing and optical materials. Only the 3D view caps render density at 1.5. The home screen loads without WebGL or a 3D scene.

## Decisions

I also considered a snowy mountain station and an overnight ferry. The station put the interesting action beyond the glass. The ferry made a rolling deck an awkward home for precision shots. A fixed pier offers three front doors, a reason for colored light, and a quiet horizon.

This replaces the earlier mode-first menu, orbitable home playgrounds and flying table picker. The storefronts take you straight to play. The debug and invite screens also use the pier instead of a practice table. The waiting room and score displays move toward the center. Overhead pool is now interactive planning, with shots still taken from the cue. Hockey no longer requires capturing the mouse. Immersive pool playback, the V shortcuts, wagers in single increments and existing online room semantics remain.

## Verification and limits

- Build, typecheck, formatting and lint passed. All 295 unit tests passed. Thirteen focused browser tests covered the pier, shortcuts, setup, fallback, debug menu, connection handling, code/link joining and host transfer. I separately played all three games with two isolated browser contexts using private links. The full legacy end-to-end suite was not run. Old playground and menu-camera assertions were replaced. Older coordinate-based gesture and small-screen layout tests may need recalibration.
- [Screenshots](after/) are 1440 × 900. The waiting room capture masks the local invite address. Local WebM captures in the ignored video directory show a deal, a planned break and a hockey rally. I reviewed sampled frames and checked both 1× and 2× device scale. A short 2× hockey sample on the build VM averaged about 55 browser animation frames per second. This is not a measurement on Apple silicon.
- The bay is a fixed illustration. It does not rotate with the pool cue, and the reflection map approximates the architecture. Narrow screens, crowded split hands and long names are less refined. The underlying checkout did not yet have the later proposed guide toggle, selectable hockey difficulty or pool and hockey sound sets. This branch retains the existing CPU behavior, guide and blackjack audio.
