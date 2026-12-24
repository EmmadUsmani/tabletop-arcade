# Meridian · Observation Lounge

![The three tables on Deck 07](after/01-lounge.jpg)

The evening crossing has just left port. Through the windows there is still
a little sun on the water. Every game starts in this one room aboard the
Meridian, with the tables themselves acting as the menu.

## A first visit

- **Alone** — Select a table to sit down with one CPU. **Game settings** lets
  you name your seat, change the number of opponents and set blackjack rules.
- **With friends** — Switch to **Host friends** and select a table. Name your
  seat and create the room. The cream ticket carries a code and a copy button.
  Send the link, wait for the second name to appear and start. Private is the
  default. **Join a room** opens both code entry and the public directory.
- **Pool** — Press V, click the cloth where you want to aim and watch the
  camera descend onto that line. Drag across the felt to refine it. Drag on
  the large ivory ball for spin. Pull the cue back and release to strike.
- **Blackjack** — Click a denomination to commit that bet immediately. Use the
  number field for any other whole amount from 1 to 100. The camera leans
  toward your cards when you can hit. Click the cards or use the action bar.
- **Air hockey** — Move the pointer over your half of the rink. Click to push.
  V lifts the view above the rink. Relative mouse lock, keyboard and touch
  dragging are also available.

## What changed

| Area | Design |
| --- | --- |
| Entrance | A single wide view of three lit tables replaces the rotating demo and stacked menu. One switch changes every table from solo to hosting. Exiting returns to the lounge. |
| Friends | Direct code entry, prefilled room title, private invitations by default and a central boarding pass with a seat list. The link field is masked in the published screenshot. |
| Space | An original pre-rendered entrance, then a live 3D set with a curved window wall, sunset reflections, varnished teak, brass footrests and leather stools. A shared environment map supplies reflections on the equipment. |
| Cards | Printed pips, new backs, larger fans for small groups, numbered chips, stippled emerald baize and a central betting rail. The host gets a moving close view for up to three seats. Larger groups keep the wide view for legibility. |
| Billiards | Higher sight line, more space around a moving ball, textured cushions and rails, soft contact shadows, overhead point-to-aim and an independent spin control that leaves the cue clear. |
| Rink | Low, wide camera, cream perforated bed, painted stripes, brass corner caps and lacquered strikers. Pointer rays intersect the surface in either view. A normal-speed CPU waits three seconds before the opening rally. |

Game rules, room ownership, reconnection, public listings, server physics
and account-free play carry over. The lounge is a shared visual setting.
Each game still has its own room and invitation.

## Other directions

A desert motel would have put each game behind a numbered door. That made
friends hunt for their table. A ski lodge offered strong firelight and snow
but put the most interesting view outside. The ship allowed a long continuous
window line, a reason for the three games to share a room and a recognizable
horizon even at cue height.

## Earlier decisions revisited

The interactive home playgrounds gave way to one-click entry. The older
single-player setup is optional. The pool planning camera now accepts a shot
line, and the aiming camera is higher than the old cue-level view. Blackjack
trades the fixed whole-table composition for a closer decision view when
space permits. Mouse capture in hockey is optional. The material treatment
leans into simulation while betting remains points only. Existing accessible
HTML actions and text descriptions remain available.

## Review and limits

The first pass hid the windows from inside the set and put the shot controls
over the cue. A second pass fixed both and added the close blackjack view.
Watching recorded breaks exposed hard offset shadows and a gap while the
renderer loaded. The last pass softened contact shadows, kept the entrance
visible until first draw and delayed the CPU face-off.

The entrance is a still with interactive targets. The transition into play
is a dissolve, and the set is rebuilt at each game's scale. The ocean and
window lighting are baked. There are no animated passengers. Narrow views
use a compact list, and very wide screens stretch the entrance. An unusually
slow load can still outlast the face-off delay. The desktop target was
reviewed at 1440 × 900 in headless Chrome. Apple hardware was unavailable.

[Room setup](after/02-host.jpg) · [Invitation](after/03-invite.jpg) ·
[Friends](after/04-friends.jpg) · [Break](after/05-break.jpg) ·
[Plan](after/06-plan.jpg) · [Follow](after/07-roll.jpg) ·
[Face-off](after/08-rink.jpg) · [Rally](after/09-rally.jpg) ·
[Betting](after/10-betting.jpg) · [Decision](after/11-cards.jpg) · [Dealer](after/12-dealer.jpg)

## Verification

Build, type checks, lint and 296 unit tests passed. All 61 browser cases
passed across the full run and focused reruns. The old demo interaction
tests were replaced with direct boarding, hosting and in-game input tests.
The browser checks for camera positions, physical controls and pixel colors
now reflect the changed set.

In four-second samples during a hockey rally, a pool break and a blackjack
deal, headless Chrome delivered 60 animation callbacks per second with
95th-percentile intervals of 16.7–16.8 ms on the build VM. This measures
browser scheduling, not GPU render time. The three WebP assets total about
836 KiB. Only the entrance image is needed before choosing a game.

Short silent captures are in the local, ignored `video/` directory.
See [art credits](../credits.md) and [audio credits](../sound-credits.md).
