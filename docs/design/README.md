# Sun Club • Tabletop Arcade

A sunny boardwalk sports club in a box. Think screen-printed team gear, enamel toys and a grinning sun that turns up on everything from card backs to center ice. The invitation is to pick something up and play.

[![Blackjack picker](after/blackjack-home.png)](after/blackjack-home.png)

## A two-minute tour

1. On the home screen, click the deck, turn a card and knock over a stack. Pick Pool, pull back the cue, then fly to Air hockey and drag a mallet.
2. Pick Pool → Single player → Play pool. Look above the rail, tap V twice, then shoot the break. The follow camera rises to show the spread.
3. In Multiplayer, create a private Blackjack room, add CPUs and start. Place a bet to see the deck artwork in flight and the active seat change.
4. Start Air hockey in single player. Click into the rink, block a return and watch the goal and score respond together. The separate `/debug` route gives one-click starts for all three.

## What I saw in the original

The strongest idea was already working. The picker is a real toy. Pieces keep moving after a toss, the camera travels between games and the first-person views communicate where you are sitting. Those cues are worth keeping.

The biggest constraint was composition. A full-width status strip, small left-side menu, instructions at the opposite edge and a centered table all asked for attention at once. The menu covered part of the toy. Brown-black panels, thin gold rules and a delicate serif gave a private-club tone even to hockey. Room settings and the current move had similar visual weight.

- **Blackjack** had convincing stacks, flips and seat placement. Warm light yellowed the paper, small ranks tucked under adjacent cards and the wooden lip blended into the surround. The strongest movement was the deal, but most of it happened close to the cloth.
- **Pool** had an excellent line of sight down the cue. The brown void above the far cushion consumed a third of the view. Uniform cloth and flat highlights made depth harder to judge. On the break, the close tracking shot could lose the rest of the rack quickly.
- **Hockey** had immediate control and a clear goal axis. The pale mallets faded into the ice, especially at the far end. A small scoreboard and a puck with no trace made a fast bank shot hard to reconstruct.

## Three routes considered

| Route | What it offered | Decision |
| --- | --- | --- |
| Night league | Dark lacquer, illuminated edges, broadcast score graphics | Strong puck contrast, but the card game drifted toward a casino. |
| Workshop | Pale wood, milled pieces, soft daylight and quiet book typography | Beautiful at rest. Less expressive during a goal or the break. |
| **Sun Club** | Sporting pennants, saturated plastic, printed paper and a shared mascot | Gives the games a friendly identity at every camera distance. Printed detail stays cheap to draw. |

## Design system

- **Ink and paper.** Navy `#14264B`, milk `#FFFDF4`, team blue `#234EEF`, yellow `#FFCE36`. Butter, mint and sky paper identify each game. Red and blue mark opposing ends. The current seat or selection gets a yellow tab.
- **Type and controls.** Barlow Condensed Black Italic for names, scores and short calls. DM Sans for instructions, buttons and figures. Thick outlines, a short solid shadow and a small press movement give controls a physical edge. [Font credits and licenses](../credits.md).
- **Composition.** The selected title anchors a left column. The camera shifts the playable surface right. A smaller HUD leaves the middle for play, with score and actions separated. Hockey puts both scores together over the goal axis.
- **Objects and light.** Cool fill, warm key and a back edge separate glossy rails from matte, grainy cloth. Printed marks, the seaside panorama and mascot are generated locally. Pool uses a small shader addition for window reflections. The boards reuse existing proportions and collision geometry. New layers, trim, handles, puck rings and surface prints carry the redesign.
- **Motion.** Cards turn earlier, lift and bank before settling into a wider fan. The cue ball leaves a short wake. A brief white and yellow burst marks the first object ball's movement. The puck has a tapered amber trail and the score pops on a goal. Trails and impact marks follow displayed positions or replay samples. No simulation timing changes.

## Comparable captures

All pairs are 1440 × 900. They show real sessions, so deals, room codes and moving positions vary. The share URL origin is obscured in both waiting-room captures.

| View | Original | Sun Club |
| --- | --- | --- |
| Blackjack picker | [Before](before/blackjack-home.png) | [After](after/blackjack-home.png) |
| Pool picker | [Before](before/pool-home.png) | [After](after/pool-home.png) |
| Hockey picker | [Before](before/hockey-home.png) | [After](after/hockey-home.png) |
| Solo setup | [Before](before/setup.png) | [After](after/setup.png) |
| Private waiting room | [Before](before/waiting.png) | [After](after/waiting.png) |
| Mid-hand | [Before](before/blackjack.png) | [After](after/blackjack.png) |
| Aim | [Before](before/pool.png) | [After](after/pool.png) |
| Shot in motion | [Before](before/shot.png) | [After](after/shot.png) |
| Rally | [Before](before/hockey.png) | [After](after/hockey.png) |

## Scope and next pass

The picker, setup, rooms, HUDs and effects run in the client. Rules, network protocol, physics, audio, game modes and default views are unchanged. No downloaded models, environment maps or textures. The two local fonts are the only new third-party art assets.

The exploration targets desktop. The table shadows on the paper are approximate, the panorama repeats when turning, and the contact burst is timed to the nearest replay interval. Reviewing frame sequences led to a wider pool follow, more space under the near hockey rail, lower contrast under the puck and more separation between ranks.

Next I would profile on integrated graphics, test busy seven-seat and split-hand layouts, adapt smaller windows, polish the secondary popovers and replace the CSS override layer with shared component styles. The original browser tests need a review of picker labels, positions and screenshots. The existing unit suite, checks and build passed. The full browser suite was not run.
