# The night train

Tabletop Arcade is a pixel-art train standing at a dusky platform. Each game
has its own carriage, and in each carriage a real table is bolted to the
floor. You buy a ticket, the train departs, and the game lasts as long as the
ride.

Screenshots are in [`after/`](after). Recordings go in `video/`, which is kept
out of git.

![Blackjack at golden hour](after/06-blackjack-full-table.png)

## Why the two halves belong together

**One palette, one light, two renderers.**

- **The windows light the table.** A single function describes the light that
  falls through the carriage windows. The pixel shader uses it to step tones
  up and down a ramp. The table's materials use it as a real light with
  shadows. The same patch of sun crosses a pixel passenger and then the cloth.
- **The scenery gets in the way.** The hedges and trees you see passing are
  the ones that shade the table.
- **One set of colours.** Sun, sky and lamp colours come from the same
  time-of-day palettes that paint the country. As dusk falls outside, the
  light on the balls changes with it.
- **The table reflects the carriage.** Brass, lacquer and pool balls mirror
  the pixel room around them, about 15 times a second.
- **Moments that only work with both.** In a tunnel the country vanishes, the
  carriage dims, and passing lamps sweep window-shaped light over the table.

**Fuzzy but clean.** The world is drawn at about 480×300 and enlarged by a
whole number, so every pixel is the same size. Each one bleeds slightly into
its neighbours, and that is the only fuzz. The interface sits on the same
grid. Scenery scrolls by whole pixels, wall dither is fixed to the wall, and
distant walls use smaller redrawn versions instead of blurred ones.

## What changed

### Getting to a game

| Before | Now |
|---|---|
| Menu panel over a table | Walk along a train and look in at three lit tables |
| Settings form | A ticket with punched choices |
| Room list | A departures board |
| Waiting room panel | You are already in the carriage. Friends take their seats as pixel passengers, and the host presses Depart |
| "CPU 1" | Eight passengers with names, faces and moods. You pick one to travel as |
| A finished room was a dead end | A last stop with standings, and **Ride again** |

The ride is the progress bar. Blackjack goes from golden hour to dawn over its
hands, pool as balls go down, air hockey as goals go in.

### Blackjack

- Everyone faces you along the far side, so you can read all seven hands.
- Bet by clicking real chips onto the circle. Your last bet is already down.
- The next hand opens by itself.
- Single-key controls: H, S, D, P. You can also click your cards to hit.
- Dealing is slower and easier to follow. CPU bets are quicker.

### Pool

- You stand side-on with the whole table in view, and the cue swings to
  wherever you point.
- Space, V or the wheel gets you down behind the cue for fine aim.
- One gesture shoots: hold, pull back, let go. The sliders are gone.
- Contact follows about half a second after you let go, as one backswing.
- **The break works now.** The old rack was so perfect that a square,
  full-power break was a foul every time in testing. Uneven hairline gaps and
  a faster break stroke make most of them legal.
- New room setting: aim guide on or off.

### Air hockey

- The mallet follows the mouse directly. Mouse capture is gone.
- The browser plays the rink forward with the server's own rules, so your hits
  land at once. The server still decides everything.
- New room setting: easy, medium or hard CPU.

### For everyone

- Four reactions, on buttons or keys 1 to 4. Your passenger acts them out.
- Real things sound real, and the interface, scores and fanfares are chip
  tones. Pool and air hockey have sound for the first time.

## Owner decisions I overturned

| Decision | Now | Why |
|---|---|---|
| Pool is aimed in first person | Aimed standing, with first person one key away | You can see the shot, the room and the other players at once |
| Pool camera presets and the follow camera | One camera that knows when to stand up | The standing view already shows the whole shot |
| Half-second hold before a shot rolls | One short backswing | A pause after letting go felt broken |
| Air hockey uses pointer lock and has an overhead view | Direct mouse, one view | You can play straight away |
| Home page playgrounds | Removed | The tables are on show, and real play is two clicks away |
| CPUs think for 0.7 to 1.5 s per decision | Halved for bets only | A full table took too long to bet |
| React Three Fiber | Plain three.js | One canvas carries you from platform to table |

Kept: fair rules, server authority, shared rooms by link or code, no accounts,
nameless solo play, a hidden `/debug`, and controls that are real buttons.

## Concepts I turned down

- **A lamp that turns pixels real.** Everything under the light is realistic
  and dissolves into pixels outside it. Lovely as a still, but the edge
  would never stop moving over the thing you are reading.
- **A film stage with a pixel wall behind a real table.** The light would be
  honest, but it gave no reason to be there and nowhere for friends to sit.
- **A rooftop at sunset.** Good colour, but nothing changes during a game.

The train won because it answers several questions at once: why the view
scrolls, why the light moves, what a room is, and when a game is over.

## How the art was made

- **Passengers** are small sculptures made of soft shapes, rendered straight
  to sprite size with a material, a tone and a surface normal per pixel. The
  game lights them live. Eyes and mouths are placed by hand.
- **Carriages, train and station** are drawn in code, pixel by pixel. The
  country is four looping strips for each line.
- **Tables** are modelled in code from real measurements, with scanned wood,
  leather and wool from Poly Haven. Cards, chips, balls and prints are drawn
  at load. The jacks, queens and kings are passengers.
- `bun tools/art/bake.ts` redraws all the pixel art. Sources are in
  [credits.md](../credits.md).

## Tests

- 248 unit tests pass. I updated the ones for passenger names, animation
  timings, the shot delay, the rack and air hockey frames, and added tests for
  the break, CPU levels and puck prediction.
- The 6,000 lines of browser tests drove the old screens, so they are replaced
  by 13 new ones. They cover solo play, sharing by link and code, a full
  room, refreshing, the host leaving, both new settings and debug rooms.
- Gone with the old suite: checks on narrow screens, on individual animations
  and sounds, and an all-CPU pool game played in the browser.

## Still rough

- Narrow and phone-sized windows are untuned.
- Sound was written and checked for errors, but nobody has listened to it.
- Speed was measured on a desktop graphics card: 4 to 5 ms a frame at
  1440×900, at normal and double density. It still needs a try on the
  M2 Pro. If frames run slow, the table drops a little sharpness first.
- Passengers don't touch things. The cue and the far mallet move without a
  paw on them.
- In pool, the carriage behind you is empty when you aim towards your own side.
- Tunnels come at different moments for each player.
