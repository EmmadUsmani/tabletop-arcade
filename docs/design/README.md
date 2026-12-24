# Tabletop Arcade · After Hours

A late-night games club, photographed at arm’s length. The front door is a set of three sports posters. Choose a game and you’re at the cloth, with furniture, light and objects doing most of the work. The shared visual language is ink black, warm paper, condensed lettering and a single high-visibility yellow-green for your next action.

![Game selection](after/home.png)

## Take a turn

- **Pool** is the best place to start. Play solo, press on the front ball of the rack, pull back toward the white and release. A click without a pull sets the angle. V drops to the cue, where dragging across the cloth trims aim and pulling the actual stick takes the shot. Drag the small white ball in the controls to set spin, double-click to reset. The shot director picks up the white and follows contact. The camera menu still supports custom choices.
- **Blackjack** has a row of single-click wagers. Choosing one commits it immediately. The number field and Place bet still take any integer from 1 to 100. Watch the deal, lean in to read your cards and click them to hit. The camera returns to the group between turns. Switch off Close-ups to keep the wider composition. Larger groups stay wide.
- **Air hockey** plays across the screen on desktop. Both seats defend the left goal. Watch the opening countdown, move over your half and click to strike. V lifts the view. Mouse lock, keyboard nudges and Space are also available. Portrait keeps the end-on view.

The sliders icon on a poster opens solo options. One-click play uses one CPU, five hands for blackjack, 8-ball for pool and first to seven for hockey. The solo nickname is optional and remembered. Host room starts with a suggested name, which you can edit. Share the invite link or the five-character code. Room browser goes directly to joining by code and public listings. No accounts. Server rules, seat recovery, CPU decisions, physical outcomes and synchronized multiplayer playback are shared with the original.

## How the look works

The photographs are original generated art. The games render live geometry. A shared panoramic club interior supplies the backdrop and material reflections. Pool uses procedurally grained walnut, woven cloth with cushion falloff, soft moving contact shadows and ceiling lights reflected in polished resin. Blackjack uses wine-coloured cloth, newly printed court cards, pips, patterned backs and denomination inlays. The rink has moulded handles, cast shadows, cool and warm goal lighting, face-off circles and perforations. See [credits](../credits.md).

The gallery doesn’t start WebGL. The 3D runtime and room panorama load on entry. Pool and blackjack render on demand. Hockey renders continuously for local mallet prediction. The server holds a normal opening face-off for three seconds so the CPU cannot attack during the first frames of loading. Fast test rooms bypass this delay.

## Choices and trade-offs

I considered a walkable club with a camera travelling between tables, and a live sports desk with broadcast angles, replays and statistics. Walking would add navigation before every game. A broadcast desk would give the best screen space to spectators. The selected approach gives the player a different physical interaction in each game and a short path back into play.

This deliberately reverses earlier guidance about interactive home playgrounds, a single selected background, mandatory first-person pool shooting, end-on hockey with mandatory pointer lock, and always showing every blackjack seat. The new views prioritize shot geometry, lateral tracking and card legibility respectively. I also leaned into realistic club materials and simulator-like aiming while keeping chips as points. Existing recorded blackjack effects remain. No new audio was added.

## Limits

- Desktop is the target. Narrow screens keep compact controls and lose the blackjack quick chips and close-ups. Rare overlaps and long names deserve more device testing.
- The room is a fixed panorama. It has no positional parallax. The court cards are stylized and the close-up director is limited to three seats.
- The opening countdown is fixed. A slow device can still finish loading late. The desktop render has been exercised in headless Chrome on Linux. Apple silicon and Safari performance are unverified.
- The old home-playground tests have been replaced by gallery and live-game gesture tests. Camera, color and control assertions follow the new views. The originals in docs/screenshots are retained for comparison. New captures are in [after](after/). Local motion samples are in the ignored video directory.

## Review material

All captures are 1440 × 900. The invite URL in the waiting room screenshot is masked for the public repository.

| Flow | Frames | Local recording |
| --- | --- | --- |
| Entry | [Setup](after/setup.png) · [Host](after/host.png) · [Browser](after/browser.png) · [Waiting](after/waiting.png) | |
| Pool | [Line up](after/pool.png) · [Pull](after/pull.png) · [Sight down the cue](after/cue.png) · [Break](after/break.png) | `video/pool.webm` |
| Blackjack | [Bet](after/bj.png) · [Close-up](after/hand.png) · [Dealer](after/settle.png) | `video/bj.webm` |
| Air hockey | [Countdown](after/ice.png) · [Rally](after/rally.png) · [Above the rink](after/rink.png) | `video/ice.webm` |

The first pass crowded the cue and the nearest stack. The cue view now moves controls to the side, and the blackjack camera clears the action strip. After reviewing the replays I softened the ball shadows, reduced repeated number marks, added reflected lamp panels and gave the hockey CPU the same opening hold as the human players.

Checked the production build, static checks and 297 unit tests. The 61 browser scenarios passed across the main run and targeted retests. I also joined a private room from a second browser context by link for each game. A short two-seat hockey sample reached 60 animation callbacks per second in headless Chrome. That sample measures browser scheduling only. GPU frame time on the target laptop remains unverified.
