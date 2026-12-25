# Lantern Lake

Three real tables float in the same hand-drawn evening. The point of contact is
the seam. A card settles, light spills over the cloth, and gold pixels run out
toward the shore. The frog jumps. A goal sets off fireworks above the houses.

[Home](after/home.png) · [Deal](after/deal.png) · [Break](after/break.png) · [Goal](after/goal.png)

## Try it

- Pick a sprite to start immediately against one CPU. Left and right select,
  Enter plays. Solo settings gives you seat count, nickname and rules.
- Play with friends opens a private room form with a suggested room name.
  Share a link or code before starting. Public rooms still work.
- **Pool** starts low behind the cue. Hold Space up to one second and release
  for the break. After the break, plan from above and click directly on
  the cloth to aim. V takes you back behind the cue for fine adjustment.
  Drag the red dot on the lower-right cue ball for spin, then pull back the stick.
- **Blackjack** has one-click stake chips plus exact entry. The lens leans
  toward small tables when it's your decision. Click your cards to hit.
- **Air hockey** maps the mouse through the camera onto the playing surface.
  Move immediately, click to push. Lock mouse still gives relative control.
  The camera sits higher to make the corners easier to defend.

## Why this world

I considered a pinball workshop with impact-powered mechanical signs, and a
broadcast arena with reactive crowd tiles. Both compete with the aim line
and cards. The lake lets the same small disturbance read three ways, as
reflected light, spray and movement at a distance. The idle sky stays still
even as the camera flies.

The first pool mockup exposed the mismatch between the sunset and flat cloth.
The final light rig uses a generated panoramic reflection map with lanterns
and softboxes, warm side lights, contact shadows and a brief point light at
the projected impact. The cloth and lacquer have procedural grain.
Card motion and sampled ball travel drive the effects locally. Pool sparks
mark the first visible movement of each ball and pocket drops, so glancing
contacts later in a roll can be silent visually. Hockey uses the server's
rally change and scorer.

The scenery is built in code on a seeded 480 × 300 canvas. Mountain ridges,
tiled roofs, cherry branches and reflections are painted once. Water glints
and lights step at 12.5 Hz. The foreground effects use the same pixel grid.
Sprites use 72 × 52 cells. They are drawn once and cached as PNGs to keep
them visible when Chrome resets its drawing buffers. Three.js renders
separately. The DPR cap is 1.25 for continuous hockey and 1.5 for the two
on-demand scenes.
Fonts and licenses are in [credits](../credits.md). Sound is unchanged.

## Decisions and limits

The earlier interactive home playgrounds and mode-first menus gave way to a
single game selector. That keeps WebGL off the first load. Private rooms
are the default for friend links. Overhead play replaces the planning-only
restriction so pointing at a target can be a complete shot. The blackjack
camera moves in for decisions and the hockey mouse no longer requires capture.
Existing room, physics, CPU and scoring logic stays authoritative.

The lake is a fixed stage, so camera flights have no background parallax.
The contact shadows are approximations. The most crowded split-hand layouts,
short windows and phones still need tuning. Quick play uses Me and a five-hand
blackjack game. Use Solo settings for a custom name or longer session.
The server build here did not include the proposed hockey difficulty or
pool guide options. This branch keeps its existing CPU behaviour and guide.

## Review

Screens in [after](after/) are 1440 × 900 CSS pixels. Local WebM clips are
in the ignored video directory. The pool capture uses device scale 2.
In three-second samples at 1440 × 900, headless Chrome on the build
VM averaged 54 animation frames per second at 1× and 53 at 2× in hockey.
These are short browser measurements. The M2 Pro remains untested.

The build, typecheck, lint and 295 unit tests passed. Browser checks ran in
batches with a single worker. They cover linked rooms, seat recovery, CPU
play, card and chip input, cue placement, both hockey control modes and the
new selector. The selector checks actual sprite pixels. Camera checks allow
moving water and impact lighting while the view is locked.

### What changed after playback

- A low, flat-green prototype hid the rails and made the ball look matte.
  Raising the break camera revealed the lacquer, and the environment gives
  the balls bright rectangular highlights.
- A wide control strip originally covered the stick. The low view now leaves
  the centre lane clear. The overhead view has a separate horizontal layout.
- The first hand labels covered part of the second card. Totals now sit
  farther up the cloth. The active hand gets a closer view.
- At a goal, the first burst was over before the eye could follow it. The
  sky now holds the effect for 1.75 seconds. Changes of puck direction
  trigger smaller, throttled sparks.

The waiting-room image uses an example domain in place of the live link.
The recordings have no audio track. The app keeps the existing blackjack
sounds and browser mute controls.
