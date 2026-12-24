# Design exploration: Big Pieces

**The idea:** you and your friends are the pieces. Every player is a toy pawn
on a giant game board, and each game is its own single-color world: coral for
blackjack, sunshine for pool, violet for air hockey.

| Before | After |
|---|---|
| ![](before/home-blackjack.jpg) | ![](after/home-blackjack.jpg) |
| ![](before/blackjack-play.jpg) | ![](after/blackjack-play.jpg) |
| ![](before/pool-aim.jpg) | ![](after/pool-aim.jpg) |
| ![](before/air-hockey-rally.jpg) | ![](after/air-hockey-rally.jpg) |

More pairs are in [before/](before) and [after/](after), all at 1440×900.

## What I found

What most holds the old look back: **nobody is there and nothing is anywhere.**
Tables float in a dark void with no players, so a game for friends feels empty.

| Area | Works | Doesn't |
|---|---|---|
| Identity | One table at a time, shown big | Brown, green, gold and Georgia say casino, which the brief rules out |
| Composition | The table is the hero | Vignettes hide the lack of a place. Blackjack is seen from far away, with cards too small to read |
| Color | Each game has an accent | It only tints buttons. The three games look like one app in three shades of dark |
| Type and HUD | Real, accessible controls | Small text in identical outlined boxes. The score, your turn and "Table text" all have the same weight. Pool aiming is a settings form |
| Models | Pool rails and pockets are carefully shaped | Hard edges and flat materials. Air hockey has no shadows, so nothing touches the table |
| Motion | Smooth camera flights, good pacing | Events don't land. A goal is a text box, and a potted ball just disappears |

Kept as they were: rules, pacing, camera flights, the aim guide, accessible
HTML controls and the home playgrounds.

## Directions I considered

1. **Midnight neon.** Glowing lines on black. Easy to make striking, but it is
   the expected "arcade" look. It hurts readability and needs costly glow.
2. **Rainy-day living room.** Real wood, felt and lamplight. Warm, but it leads
   back to a simulator and needs heavy textures to convince.
3. **Big Pieces.** Bold color, moulded toys and a cast of pawns. I chose this
   because it solves the emptiness, reads at a glance, looks like no other
   card or pool site, and is cheap to draw.

## The system

**Color.** One ink (`#1f1140`), one paper (white), one color per world and one
accent. Set pieces are tone-on-tone, so only pieces, cards and buttons compete
for attention.

| World | Backdrop | Table | Accent |
|---|---|---|---|
| Blackjack | `#ff7259` | Indigo `#3a2790` | Yellow `#ffd23f` |
| Pool | `#ffc933` | Teal `#12b3a2` | Coral `#ff5d47` |
| Air hockey | `#8468ff` | White, yellow rails | Yellow `#ffd23f` |

**Pieces.** One pawn shape. Each seat has a color *and* a hat, so color is never
the only cue. They watch the action, think, cheer and sulk. The same pawn is the
logo, the card back, the avatars and the cue ball's emblem.

**Type.** Bagel Fat One for titles and every numeral, including cards, chips and
balls. Gabarito for reading text, 15px and up. Both are self-hosted under the
SIL OFL ([credits](../credits.md)).

**HUD.** White moulded tiles with a thick lower edge that sink when pressed. One
bright button per moment. Match information sits at the top, your controls at
the bottom, and the middle stays clear.

**Materials and light.** Smooth vinyl, rounded edges, one key light, and a small
studio reflection made in code. Contact shadows are painted. There is no
post-processing.

**Motion.** Things drop, squash and settle. Cameras always glide. Large type
slams in only for a result. Reduced-motion settings turn off idle motion,
confetti and shake.

Tokens live in `packages/client/src/design/palette.ts` and at the top of
`styles.css`. The shared 3D parts are in `packages/client/src/design/`.

## Key moments

- **Home:** the backdrop glides to a new color, letters drop in and pieces hop up.
- **Single-player setup:** each opponent you add takes a place at the table.
- **Starting a game:** the camera walks from the waiting room to your seat.
- **Blackjack:** the camera leans to the dealer for the reveal. Wins and
  blackjacks get confetti and a big callout, and the pieces react.
- **Pool:** the cue really strikes, balls drop into the pocket with a burst in
  their own color, and the camera finds the winner for a victory hop.
- **Air hockey:** mallets squash, the puck leaves a trail, and your opponent
  shadows your play from the far end. Goals shake the table and set off the crowd.

## Real, rough and missing

**Real:** every screen above runs in the client on live game state. Typecheck,
lint (with 23 style warnings) and all 295 unit tests pass.

**Measured** at 1440×900 and 1.5× pixel density: 110–270 draw calls and
80–155k triangles per frame, about 3 ms of script per frame with the CPU slowed
4×. I had no integrated-graphics machine to test on.

**Rough:**

- Phone layouts are usable at best. Labels overlap at a full blackjack table.
- With seven players on desktop, side-seat labels cover some cards.
- Blackjack, pool and the home page now redraw about 30 times a second for idle
  motion. They used to stop when nothing moved, so battery use will rise.
- The air hockey crowd is decoration, not real players.
- `/debug` and the pop-up menus have the new style but no layout work.
- `docs/screenshots/` still shows the old look.

**End-to-end tests:** 52 of 68 pass on a real GPU. The other 16:

- 9 click or check old pixel positions on the home tables.
- 1 taps an old chip position in a blackjack room, and 1 drags to an old
  position on a narrow pool screen.
- 1 checks for the old wood and pocket colors.
- 2 check label spacing on a phone.
- 2 wait for the picture to stop changing. Idle motion explains the pool one.
  I didn't trace the air hockey one, which waits after switching to overhead.

With the software renderer the suite normally uses, 33 failed in an earlier run,
because the scenes are heavier to draw there. Full implementation should add a
low-detail test mode.

## Decisions I'd question

Nothing changed here; these are for you to decide.

- **Overhead for ball in hand** is the one flat moment left in pool. A low
  three-quarter view would keep the room and the pieces in sight.
- **No lines past first contact** is right. The guide could also be shorter at
  high power, to keep long shots tense.

## What I'd do next

1. Let players pick their piece's color and hat, and show it to everyone. This
   needs a small server change.
2. Design the phone layouts.
3. Add emotes: tap your piece to wave, cheer or tease.
4. Add pool and air hockey sounds to match the strikes, drops and goals.
5. Give each world a second set, such as a night version, as a room option.

Free textures and environment maps wouldn't help this direction. Its flat,
moulded surfaces depend on having no surface detail.
