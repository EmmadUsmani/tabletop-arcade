# Sunset Limited

![The three game windows](after/01-platform.png)

A coastal train at the end of the afternoon. The gold sign, striped carriage and three cats belong to a tiny pixel world. Pull up a seat and the things within arm’s reach come into sharp focus.

## Take a ride

- Pick a window for an immediate private game against one CPU. Left and Right move between windows, Enter boards. **Solo settings** changes the game, seats, nickname and applicable rules. **Multiplayer** creates rooms, lists public ones and accepts codes. Send the invite link from the waiting room to a friend.
- **Pool** opens wide. Click or drag across the cloth to point the cue, pull the shaft back and release, or set power and shoot. Try **V** before the break. It drops down behind the ball, where Shift makes horizontal drags finer and the visible red dot sets spin. Both angles can shoot. The camera follows the collision before returning to the next turn.
- **Blackjack** has a row of five one-click wagers. Each chip commits its value immediately. The number field still handles any legal bet. In small games the front seat leans in for a decision, then eases out for the dealer. The lower strip repeats your hand total next to the actions.
- **Air hockey** follows the mouse over your own half. Click or press Space for a push. Lock mouse remains available for relative motion. Try V for a straight-down view. Goals get a short reaction from the window seats.

## How the picture works

![A pool break in flight](after/07-break.png)

The horizon, sea, city lights, upholstery, title lettering, lamps, cats and props are original drawings on a 480 × 300 grid. [Art source](art.py) uses integer shapes, hand-set outlines, bitmap lettering and a seeded generator for small variations. Run it with Python and Pillow from the client public directory. At the target size each source pixel covers three CSS pixels. A subpixel blur softens the carriage. The water switches between four aligned frames. A fixed layer keeps scene-camera motion away from the pixel grid. Reduced motion holds the water still.

The same warm window pattern appears on the cloth, on the ice and in the reflections. [CarriageLight](../../packages/client/src/CarriageLight.tsx) constructs a floating-point lighting map from bright rectangular panes and overhead strips. Mipmapped cloth gets baked rim shading, shafts of light and seeded grain. The pool rails have directional wood grain. Ball shadows combine a soft contact patch with a displaced shadow. The rink has a new perforation pattern and turned mallets with a raised lip. Cards use mirrored corner indices and counted pips. Blackjack keeps its live shadow map.

The station needs no 3D canvas. Hovering or focusing a game starts its scene download. WebGL resolution caps at 1.5×, while lettering and the pixel scene follow the display independently. [Font credits](../credits.md) and [existing sound credits](../sound-credits.md) cover external assets.

## Decisions

I explored a rooftop arcade with city lights and a forest lodge with a fire. The rooftop made every highlight compete with neon. The lodge offered warm light but no obvious way to choose a game. Train windows gave me both a navigation system and a repeated shape to reflect in polished objects.

This changes several earlier directions in MISSION and STEERING. The home playgrounds and mode-first picker gave way to immediate play. The waiting room is a centered ticket. Scores share a station sign across the top, and regular turn actions sit together below the table. Pool starts from an oblique whole-table view and allows shots there, so a beginner can see the pockets while lining up. The closer view and saved replay preferences remain. Hockey starts higher and mouse lock is optional so players can go straight into a rally. Room authority, reconnects, CPUs, rules, collision simulation and replay timing stay on the existing server.

## Review notes

The first composition put the old green cloth in front of the windows. It looked flat. The lighting pass added the pane reflections, edge falloff and contact shading. The next pass moved spectators out from behind the rails and grouped controls clear of the play area. Motion review led to warming up scene downloads, and testing the wide view exposed an invisible spin hit target that interfered with placement.

- [Screenshots](after/) cover the station, solo and room setup, the waiting room, all three tables and camera changes. The invite address is masked. Local WebM recordings are in the ignored video directory.
- Desktop is the target. On phones the platform art can be small, and long names, crowded scoreboards and split hands need another layout pass. The carriage is a fixed illustration, so a rotating follow shot does not reveal another wall. Reflections approximate the carriage. Face cards use large rank and suit emblems. Device scale 1 and 2 were checked in headless Chrome. Performance on Apple silicon remains unmeasured.
- The existing checkout did not have the proposed hockey difficulty picker or pool aim-guide toggle. Hockey uses its existing CPU and the guide stays on. There is no new audio.
- The original home-playground tests, landing flight, orbit and backdrop checks, debug backdrop checks and landing WebGL fallback expectations describe the retired picker. Pool tests that require initial first-person aim, planning-only overhead, old screen coordinates or old pixel colors also need migration. The new sunset browser suite covers quick play, immediate wagers, shared whole-table shooting, cue placement and unlocked hockey. The hockey test now invokes the explicit lock control and isolates the goal lights from the skyline.

## Verification

Build, TypeScript, Biome and 295 unit tests passed. Seventeen distinct targeted browser tests passed across runs, including two-browser play in every game, a five-hand finish, splits, scoreboard updates, refresh, reconnect, room handover and the new controls. The full legacy browser suite was not run. The 1440 × 900 captures include a [mid-flight view](after/15-camera-flight.png). A fixed patch of the window stayed pixel-identical across the wide, moving and close camera samples at device scale 2. A short hockey sample reached about 55 animation callbacks per second on the test machine at that scale. The local recordings precede the final changes to the goal reactions and scoreboard spacing.
