# Sunset Limited · Car 05

A seaside train at the end of the day. The moving scenery, conductor and destination tickets belong to a small pixel world. The table is close enough to touch.

[Board the train](after/01-departure.png) · [Blackjack](after/03-deal.png) · [Pool](after/04-break.png) · [Air hockey](after/07-rink.png) · [Friends](after/10-friends.png)

## First ride

- Pick a ticket with the mouse or arrow keys. **Play vs CPU** starts immediately with one opponent. Blackjack runs five hands. Solo settings still offers the longer games, more seats and a remembered name.
- In Pool, press **V**, click the cloth to choose a line, then shoot in that view or come down behind the cue. Try the break at full power and watch the reflections as the follow camera moves amongst the balls.
- At Blackjack, tap a denomination, fine-tune the amount if needed, and place the bet. You can still click your stack to bet and your hand to hit. The hand controls sit along the near edge, across from the standings.
- On the rink the mallet follows the mouse on the plane of the ice. Click to push. Lock mouse is available for relative movement. V lifts the camera.
- Choose **Multiplayer** with a ticket selected. Create a private room and copy the link to a second browser. A second person can also use the code. Public browsing, rejoining, host transfer and the server's rules and simulations stay in place.

## Why a train

I considered an underwater observatory with a drifting aquarium and a midnight diner with a rainy street. The aquarium would put constantly moving highlights over the aim line. The diner worked from a seat but lost its identity when the camera lifted. A panoramic train window gives the scene a readable horizon, a passing rhythm and an explanation for the long strips of warm light on the tables.

The carriage is drawn in code at 480 × 300. One pixel occupies three CSS pixels at the target size. The landscape is seeded once, then water, birds, poles and a waving cat animate in whole pixels at 12.5 Hz. Reduced motion holds the scene still. The home screen softens the edges a little. The in-game window stays on its own layer through camera moves.

The same apricot, brass and ink colours appear in the reflection map and edge lighting. Felt, wood and perforated ice use procedural surface maps. Warm bands cross the grain, the cloth darkens near the cushions, and soft contact marks move with the balls and mallets. The blackjack cloth carries the train's name and payout. The card faces have numbered pip arrangements and larger indices.

The original Three models, animations, physics, online rooms and recorded sounds are the foundation. New scenery, game illustrations, materials and lighting are original code. [Jersey 10 and art credits](../credits.md) · [Sound credits](../sound-credits.md)

## Decisions changed

- The first choice is the game. The former free-play home tables and camera flights are retired. This also keeps Three off the launch screen. The initial JS is about 125 KB gzipped. The shared 3D chunk adds about 243 KB gzipped on entering a room.
- Overhead pool is playable. This changes the first-person-only shot rule. The default aiming camera is higher and farther back so the cue ball, contact line and rails fit together. Camera presets still govern replays.
- The rink camera is higher to make the defensive half easier to judge. Mouse capture is optional so entering play takes no extra click.
- The debug menu uses the same carriage as the regular menu. It is still reachable only by its separate path.

## Review and limits

The early pool test exposed featureless felt and hard disc shadows. The next pass added grain, window reflections and contact falloff. Playtesting moved the controls into a horizontal strip and exposed clipped score labels, a cue hidden behind the panel and a short-screen overflow. Reviewing the recordings led to an earlier background draw and a new conductor position.

At 1440 × 900 I checked browser scale factors 1 and 2. The final renderer caps the 3D buffer at 1.25× and uses a radial shadow under the table to avoid a full-screen blur every frame. Short 90-frame samples at scale 2 in headless Chrome on the build VM gave median animation-frame intervals around 16.7 ms for each game. This measures browser callbacks, not sustained GPU throughput. The target Apple laptop has not been measured.

The coastline is a fixed stage. It does not rotate with the cue, and the reflected windows are a painted light map. Passing poles do not cast moving shadows. The steepest overhead shots reveal that illusion. Very small screens, large split hands and crowded scoreboards need more playtesting. The base checkout did not include the newer aim-guide toggle or selectable hockey difficulty. This branch retains its default guide and CPU.

The selector and quick-start tests replace the retired playground tests. The overhead shot assertions now permit shooting. Earlier camera-specific drag coordinates and pixel-colour assertions outside the focused browser run may need recalibration. Local recordings in `video/` are excluded from version control.

## Verification

Build, typecheck, lint and all 295 unit tests passed. The 22 focused browser cases covered solo launch, keyboard selection, controls, two-player pool spin and cue placement, locked and unlocked hockey movement, shared links for each game, blackjack completion, reconnects, host transfer and WebGL fallback. The two camera interaction tests used updated pointer coordinates and isolated the rink from the moving scenery for image comparison. The entire historical browser suite was not run.
