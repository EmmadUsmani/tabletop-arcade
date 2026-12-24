# Fowl Play

**“I won a hand and now the duck that dealt it flies home with me.”** The arcade travels on the backs of three giant aviators. Each plane is a bird, each game is a flight, and small successes bring the pilots back as wingmates. The flock lives in this browser. It never affects the odds.

![Flight selection](after/01-fleet.png)

## Try it

1. Click the big bird to send it into a spin. Pick Sunny, Pip or Skipper along the bottom. The yellow button boards a short game with one CPU straight away. **Change** opens custom solo settings.
2. In **Blackjack**, click a denomination to stake it immediately. For any other amount, use the number box and Place bet. Click your cards to hit. Win a hand for Sunny.
3. In **Pool**, click or drag on the cloth to point the cue. Draw back the stick and release, or set power and use Shoot. Fine aim & spin exposes the precision sliders. V drops behind the ball. A clean pot earns Pip.
4. In **Air hockey**, defend the left goal. Move the mouse over your half to steer the bird, then click to push. V flies over the rink and puts your goal at the bottom. Score once for Skipper.
5. **Play with friends** opens room creation with the game preselected and a suggested name. Rooms start private. Copy the link on the boarding pass, wait for friends and start. Joining by code, public listings, host transfers, CPU seats and reconnects still work.

[Hand](after/09-hand.png) · [Pool](after/11-break.png) · [Rally](after/15-rally.png) · [Boarding pass](after/06-boarding.png)

## Why this direction

A cutaway mechanical theatre would have made the scene changes memorable but left the machines passive during play. A tiny night train with three game carriages offered a natural party space, at the cost of narrow sightlines and repetitive interiors. I picked the airborne flock because a character can be a vehicle, a dealer, a spectator, a playing piece and a souvenir.

**Changes to earlier direction.** Game selection comes before mode. The old practice playgrounds and their orbit controls gave way to the flying models and instant CPU play. Exiting returns to the fleet. Quick blackjack uses five hands. The dealer looks over a higher table, with a small camera push on your turn and larger card fans. Pool opens at an oblique angle and allows shots there. First person is optional. The saved replay modes, spin physics, live aim and follow camera remain. Hockey starts broadside on desktop with absolute aiming and optional mouse lock. The game controls sit together at the bottom and shot summaries come forward in the middle. The existing server still decides deals, collisions, scores and results.

## How it was made

- **Flight.tsx** builds the three birds from nested ellipsoids, feather pivots, rings, lens highlights and a separate rotating propeller. Their eyes blink, wings beat and heads react to the pointer and play. The sky uses a two-colour shader, rotating banks of 576 instanced cloud lobes and striped balloons built from individual panels, ropes and baskets.
- **HomePreview.tsx** puts miniature versions of the actual tables on the carriers. The room cameras use separate placements for the pilots so their heads cannot cover the action in the main views. **Flock.tsx** reads the player's own result from room snapshots and records each achievement locally. Debug rooms do not award pilots.
- **Crest.tsx** draws a shared winged insignia using paths. It appears in the computed pool dye, ice markings, blackjack felt and card backs. The existing procedural cards, stacks, cue, numbered balls and pocket geometry underpin the new tables. Hockey uses tiny 3D pilot heads on the mallets and a tapered trail sampled from recent puck positions.
- All art is made in code. [Fonts](../credits.md) and [existing blackjack recordings](../sound-credits.md) are credited separately. Pool and hockey remain silent.

## Review and verification

The first side profile concealed the table, so I banked the carrier toward the player. The first room models obscured the dealer and break shot. Moving heads out to the rail solved that. Further passes added court markings, stronger guides, responsive mallets, a clearer shot card and extra room around the overhead goals.

The [screenshots](after/) are 1440 × 900. The boarding pass uses an example invite origin. Local recordings in the ignored video directory cover the fleet, blackjack, pool and air hockey. The recordings are silent.

Build, typecheck, Biome and 295 unit tests pass. Six new browser tests cover immediate CPU entry and joining a friend by link across all three games. The 16-test browser run also covered readiness, reconnects, nicknames, host changes, settings and five-hand blackjack games. I used one headless Chrome browser at a time with separate contexts for friends.

**Remaining edges.** Desktop received the most work. Very short windows and large groups can crowd the controls. The low pool camera can show the pilots at awkward angles. The flock is local to one browser and cannot follow you between devices. The current build still triggers Vite's chunk-size warning. GPU testing used the build VM. Performance on the target laptop is unverified.

**Legacy browser coverage.** I did not run the full legacy suite. Some of its assertions describe removed interactions. The superseded checks include the orbit, deal, drag and table-flight expectations in landing and home-playgrounds, fixed screen coordinates in blackjack-controls and motion tests, first-person defaults and always-visible sliders in pool, and end-on goal colours and click-to-lock in air-hockey. The new flight tests cover the new entry path. The older coordinate and screenshot assertions still need a rewrite. The earlier steering wishlist for optional aim-guide settings, extra CPU difficulties and more sound effects is outside this pass.
