import { R } from "../../packages/client/src/world/ramps";
import { measure, write } from "./letters";
import { Pixels, randomFrom } from "./pixels";

/** Carriage exteriors with a long window cut away. Order: card, billiard, hockey. */
export const shellCell: [number, number] = [384, 188];
export const opening = { x: 32, y: 36, w: 320, h: 98 };

const liveries = [
  { body: R.red, band: R.cream, line: R.brass, name: "THE CARD CAR", tone: 3 },
  {
    body: R.navy,
    band: R.cream,
    line: R.brass,
    name: "THE BILLIARD CAR",
    tone: 3.2,
  },
  {
    body: R.teal,
    band: R.cream,
    line: R.fox,
    name: "THE HOCKEY CAR",
    tone: 3.4,
  },
] as const;

function shells() {
  const [W, H] = shellCell;
  const p = new Pixels(W * 3, H);
  for (const [cell, { body, band, line, name, tone }] of liveries.entries()) {
    const ox = cell * W;
    const x0 = ox + 8;
    const w = W - 16;
    // Roof with a clerestory and vents.
    for (let y = 0; y < 20; y++) {
      const inset = Math.round(16 * (1 - Math.sqrt(1 - ((19 - y) / 20) ** 2)));
      p.rect(
        x0 + inset,
        y,
        w - inset * 2,
        1,
        R.iron,
        2.6 + (y < 3 ? 1.6 : 0) - y * 0.05,
        0,
        y < 6 ? 0.8 : 0.2,
      );
    }
    for (let k = 0; k < 6; k++) {
      p.rect(x0 + 34 + k * 58, 1, 22, 5, R.iron, 4, 0, 0.6);
      p.rect(x0 + 34 + k * 58, 5, 22, 1, R.iron, 1.4);
      p.rect(x0 + 38 + k * 58, 3, 14, 1, R.iron, 2);
    }
    p.rect(x0, 20, w, 2, R.iron, 1, 0, -0.8);
    // Sides.
    p.rect(x0, 22, w, 130, body, tone);
    p.rect(x0, 22, w, 10, band, 4.4);
    p.rect(x0, 32, w, 1, line, 5.4, 0, 0.6);
    p.rect(x0, 137, w, 1, line, 5.4, 0, 0.6);
    p.rect(x0, 151, w, 1, body, tone - 1.6, 0, -0.8);
    for (let x = x0; x < x0 + w; x++) p.shade(x, 22, 0.8);
    // The long window.
    const { x, y, w: ow, h } = opening;
    for (let k = 5; k > 0; k--) {
      const t = [0, 1.2, 4.2, 5.8, 4.6, 1.6][k] as number;
      for (let j = -k; j < h + k; j++)
        for (let i = -k; i < ow + k; i++) {
          const r = 10 + k;
          const cx = Math.max(
            r - (i + k) - 0.5,
            i + k + 0.5 - (ow + 2 * k - r),
            0,
          );
          const cy = Math.max(
            r - (j + k) - 0.5,
            j + k + 0.5 - (h + 2 * k - r),
            0,
          );
          if (cx > 0 && cy > 0 && cx * cx + cy * cy > r * r) continue;
          p.set(
            ox + x + i,
            y + j,
            k > 4 ? body : R.brass,
            k > 4 ? tone - 1.4 : t,
            0,
            j < 0 ? 0.7 : j >= h ? -0.5 : 0,
          );
        }
    }
    for (let j = 0; j < h; j++)
      for (let i = 0; i < ow; i++) {
        const r = 10;
        const cx = Math.max(r - i - 0.5, i + 0.5 - (ow - r), 0);
        const cy = Math.max(r - j - 0.5, j + 0.5 - (h - r), 0);
        if (cx > 0 && cy > 0 && cx * cx + cy * cy > r * r) continue;
        p.set(ox + x + i, y + j, 0, 0);
      }
    // Doors at each end.
    for (const dx of [x0 + 2, x0 + w - 18]) {
      p.bevel(dx, 40, 16, 108, body, tone + 0.4, 1);
      p.rect(dx + 3, 46, 10, 34, R.glow, 4.4);
      p.rect(dx + 3, 46, 10, 1, R.brass, 5);
      p.rect(dx + 3, 80, 10, 1, R.brass, 3);
      p.rect(dx + 12, 92, 2, 10, R.brass, 6);
    }
    // The name, in gilt letters on the waist.
    write(
      p,
      name,
      ox + Math.round((W - measure(name)) / 2),
      140,
      R.brass,
      5.8,
      1,
      [R.ink, 0.8],
    );
    for (const side of [-1, 1])
      for (let k = 0; k < 40; k++)
        p.set(
          ox + W / 2 + side * (measure(name) / 2 + 10 + k),
          144,
          R.brass,
          5.4 - k * 0.08,
        );
    // Underframe, battery boxes and bogies.
    p.rect(x0 + 4, 152, w - 8, 4, R.iron, 1.6);
    for (let k = 0; k < 4; k++)
      p.bevel(x0 + 116 + k * 36, 156, 28, 12, R.iron, 2, 1);
    for (const bx of [x0 + 52, x0 + w - 52]) {
      p.rect(bx - 34, 160, 68, 6, R.iron, 2.4, 0, 0.4);
      for (const wx of [bx - 22, bx + 22]) {
        p.ellipse(wx, 172, 12, 12, R.iron, 1.2);
        p.ellipse(wx, 172, 9.5, 9.5, R.iron, 3);
        p.ellipse(wx, 172, 7, 7, R.iron, 1.8);
        p.ellipse(wx, 172, 2.4, 2.4, R.brass, 5);
        for (let a = 0; a < 6; a++)
          p.line(
            wx,
            172,
            wx + Math.cos(a * 1.047) * 7,
            172 + Math.sin(a * 1.047) * 7,
            R.iron,
            3.2,
          );
      }
      p.rect(bx - 10, 156, 20, 8, R.iron, 2.8);
    }
    p.rect(x0, 183, w, 0, R.iron, 1);
    // Gangway bellows between cars.
    for (let k = 0; k < 8; k++) {
      p.rect(ox + k, 44, 1, 108, R.ink, k % 2 ? 2 : 0.8);
      p.rect(ox + W - 1 - k, 44, 1, 108, R.ink, k % 2 ? 2 : 0.8);
    }
  }
  return p;
}

/** The locomotive, 300 by 188, facing left. */
function engine() {
  const p = new Pixels(320, 188);
  // Boiler.
  for (let y = 0; y < 62; y++) {
    const u = (y - 31) / 31;
    const inset = Math.round(6 * (1 - Math.sqrt(1 - u * u)));
    p.rect(
      40 + inset,
      62 + y,
      178 - inset,
      1,
      R.green,
      3.6 + (y > 6 && y < 14 ? 1.6 : 0) - Math.max(0, u) * 1.6,
      0,
      -u,
    );
  }
  for (const x of [66, 104, 142, 180])
    for (let y = 0; y < 62; y++)
      p.rect(
        x,
        62 + y,
        3,
        1,
        R.brass,
        5 - Math.abs((y - 12) / 18),
        0,
        (31 - y) / 31,
      );
  // Smokebox, door and lamp.
  for (let y = 0; y < 66; y++)
    p.rect(
      34,
      60 + y,
      26,
      1,
      R.iron,
      2.4 + (y > 8 && y < 14 ? 1.2 : 0) - Math.max(0, (y - 33) / 40),
      0,
      (33 - y) / 33,
    );
  p.ellipse(35, 93, 9, 28, R.iron, 1.8);
  p.ellipse(33, 93, 7, 24, R.iron, 3.2);
  p.ellipse(31, 93, 2, 3, R.brass, 5);
  p.bevel(26, 48, 16, 14, R.brass, 4.6, 1);
  p.ellipse(27, 55, 4, 5, R.glow, 6.6);
  // Chimney, dome, whistle.
  p.rect(48, 26, 16, 36, R.iron, 2.6, -0.2, 0);
  p.rect(50, 26, 3, 36, R.iron, 4);
  p.rect(44, 20, 24, 8, R.brass, 4.8, 0, 0.5);
  p.rect(44, 20, 24, 1, R.brass, 6);
  for (let y = 0; y < 20; y++) {
    const half = Math.round(
      13 * Math.sin((Math.PI / 2) * ((y + 1) / 20)) ** 0.6,
    );
    p.rect(
      122 - half,
      44 + y,
      half * 2,
      1,
      R.brass,
      5.4 - y * 0.08,
      0,
      0.6 - y * 0.03,
    );
  }
  p.rect(160, 50, 3, 14, R.brass, 5.4);
  p.rect(158, 48, 7, 3, R.brass, 6);
  // Cab.
  p.bevel(216, 30, 74, 104, R.green, 3.4, 1);
  p.rect(206, 24, 92, 7, R.iron, 3, 0, 0.7);
  p.rect(206, 30, 92, 2, R.iron, 1);
  for (const x of [226, 256]) {
    p.bevel(x, 42, 24, 30, R.brass, 5, 1);
    p.rect(x + 2, 44, 20, 26, R.glow, 4.6);
    p.rect(x + 2, 44, 20, 5, R.glow, 3.4);
  }
  write(p, "TA 21", 236, 96, R.brass, 5.8, 1, [R.ink, 1]);
  p.rect(222, 86, 62, 1, R.brass, 5);
  p.rect(222, 112, 62, 1, R.brass, 5);
  // Running board, cowcatcher, wheels and rods.
  p.rect(26, 126, 272, 5, R.red, 4, 0, 0.6);
  p.rect(26, 131, 272, 3, R.red, 2);
  for (let k = 0; k < 22; k++)
    p.rect(
      26 - Math.floor(k * 0.7),
      134 + k * 2,
      14,
      2,
      R.red,
      k % 3 === 0 ? 2 : 3.8,
    );
  p.rect(34, 134, 262, 18, R.iron, 1);
  for (const [x, r] of [
    [62, 13],
    [94, 13],
    [146, 24],
    [198, 24],
    [250, 24],
  ] as const) {
    p.ellipse(x, 184 - r, r, r, R.iron, 1.2);
    p.ellipse(x, 184 - r, r - 2.5, r - 2.5, R.red, 3.8);
    p.ellipse(x, 184 - r, r - 5, r - 5, R.iron, 1);
    for (let a = 0; a < 10; a++)
      p.line(
        x,
        184 - r,
        x + Math.cos(a * 0.628) * (r - 4),
        184 - r + Math.sin(a * 0.628) * (r - 4),
        R.red,
        3.4,
      );
    p.ellipse(x, 184 - r, 4, 4, R.brass, 5);
  }
  p.rect(118, 166, 142, 4, R.iron, 5.4, 0, 0.7);
  p.rect(118, 170, 142, 1, R.iron, 2);
  p.rect(74, 152, 34, 16, R.iron, 3.4);
  p.rect(74, 152, 34, 2, R.brass, 5);
  for (const x of [146, 198, 250]) p.ellipse(x, 168, 3, 3, R.brass, 5.4);
  p.rect(290, 118, 30, 30, R.iron, 1.6);
  return p;
}

/** Things that stand on the platform. */
export const props = {
  platform: { x: 0, y: 0, w: 128, h: 72 },
  lamp: { x: 132, y: 0, w: 34, h: 150 },
  clock: { x: 170, y: 0, w: 60, h: 92 },
  trunk: { x: 236, y: 0, w: 62, h: 44 },
  bench: { x: 236, y: 48, w: 84, h: 40 },
  sign: { x: 0, y: 154, w: 330, h: 58 },
  canopy: { x: 0, y: 216, w: 128, h: 34 },
} as const;

function platform() {
  const p = new Pixels(340, 256);
  const random = randomFrom(4);
  // Paving with a worn white edge.
  for (let y = 0; y < 72; y++)
    for (let x = 0; x < 128; x++) {
      if (y < 3) p.set(x, y, R.cream, y === 0 ? 5.2 : 4.4, 0, 0.7);
      else if (y < 12)
        p.set(
          x,
          y,
          R.iron,
          y === 3 ? 1.4 : 2.8 + (random() < 0.05 ? -0.6 : 0),
          0,
          0.2,
        );
      else {
        const course = Math.floor((y - 12) / 12);
        const joint = (y - 12) % 12 === 0 || (x + (course % 2) * 16) % 32 === 0;
        p.set(
          x,
          y,
          R.grey,
          joint
            ? 1.8
            : 3.2 +
                (((x >> 5) * 7 + course * 3) % 3) * 0.28 +
                (random() < 0.03 ? -0.7 : 0),
          0,
          0.9,
        );
      }
    }
  // Lamp post.
  const { x: lx } = props.lamp;
  const mid = lx + 17;
  p.rect(mid - 2, 40, 5, 104, R.green, 2.6);
  p.rect(mid - 2, 40, 1, 104, R.green, 4.4);
  p.rect(mid - 4, 128, 9, 20, R.green, 2.2);
  p.rect(mid - 7, 144, 15, 6, R.green, 3, 0, 0.6);
  p.rect(mid - 5, 82, 11, 3, R.green, 4, 0, 0.6);
  p.rect(mid - 9, 44, 19, 2, R.brass, 5);
  for (let y = 0; y < 26; y++) {
    const half = 6 + Math.round(y * 0.22);
    p.rect(
      mid - half,
      16 + 26 - y - 1,
      half * 2 + 1,
      1,
      R.glow,
      5.4 - Math.abs(y - 13) * 0.08,
    );
    p.set(mid - half, 16 + 26 - y - 1, R.green, 3);
    p.set(mid + half, 16 + 26 - y - 1, R.green, 2);
  }
  p.rect(mid, 18, 1, 22, R.glow, 7);
  for (let y = 0; y < 9; y++)
    p.rect(mid - 12 + y, 15 - y, 25 - y * 2, 1, R.green, 3.6, 0, 0.7);
  p.rect(mid - 1, 3, 3, 4, R.brass, 5);
  // Station clock. The hands are drawn live.
  const cx = props.clock.x + 30;
  p.rect(cx - 1, 0, 3, 14, R.iron, 3);
  p.ellipse(cx, 40, 28, 28, R.iron, 2.4);
  p.ellipse(cx, 40, 26, 26, R.brass, 5);
  p.ellipse(cx, 40, 23, 23, R.paper, 5.8);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const r = k % 3 === 0 ? 17 : 19;
    p.line(
      cx + Math.sin(a) * r,
      40 - Math.cos(a) * r,
      cx + Math.sin(a) * 21,
      40 - Math.cos(a) * 21,
      R.ink,
      1.6,
    );
  }
  // Luggage.
  const tx = props.trunk.x;
  p.bevel(tx, 18, 40, 26, R.rust, 3.4, 1);
  for (const x of [tx + 6, tx + 30]) p.rect(x, 18, 4, 26, R.brass, 4.4);
  p.rect(tx, 28, 40, 1, R.rust, 1.6);
  p.rect(tx + 17, 26, 6, 6, R.brass, 5.4);
  p.bevel(tx + 5, 4, 28, 14, R.teal, 3.6, 1);
  p.rect(tx + 15, 1, 8, 2, R.iron, 3);
  p.bevel(tx + 42, 24, 18, 20, R.mustard, 4, 1);
  p.rect(tx + 47, 20, 8, 4, R.iron, 2.6);
  // Bench.
  const { x: bx, y: by } = props.bench;
  for (let k = 0; k < 3; k++)
    p.rect(bx, by + k * 7, 84, 5, R.honey, 4 - k * 0.3, 0, 0.5);
  p.rect(bx, by + 23, 84, 4, R.honey, 4.6, 0, 0.9);
  for (const x of [bx + 6, bx + 72]) p.rect(x, by, 4, 40, R.iron, 2.6);
  // The arcade's name board, with bulbs round the edge.
  const s = props.sign;
  p.bevel(s.x, s.y + 6, s.w, 46, R.brass, 4.2, 1);
  p.rect(s.x + 3, s.y + 9, s.w - 6, 40, R.navy, 1.8);
  p.rect(s.x + 5, s.y + 11, s.w - 10, 1, R.brass, 5);
  p.rect(s.x + 5, s.y + 46, s.w - 10, 1, R.brass, 5);
  const title = "TABLETOP ARCADE";
  write(
    p,
    title,
    s.x + Math.round((s.w - measure(title, 3)) / 2),
    s.y + 19,
    R.cream,
    5.6,
    3,
    [R.red, 3.6],
  );
  // Ironwork canopy edge.
  const c = props.canopy;
  p.rect(c.x, c.y, c.w, 8, R.cream, 4.4);
  p.rect(c.x, c.y + 7, c.w, 1, R.cream, 2.4);
  for (let x = 0; x < c.w; x++) {
    const k = x % 16;
    const drop = 14 + Math.round(6 * Math.sin((Math.PI * k) / 15));
    for (let y = 8; y < drop; y++)
      p.set(c.x + x, c.y + y, R.cream, k === 0 ? 2.2 : 4 - (y - 8) * 0.04);
    if (k > 5 && k < 10)
      for (let y = 10; y < 14; y++) p.set(c.x + x, c.y + y, 0, 0);
  }
  return p;
}

/** Small effects, 16 by 16 each. */
export const bits = [
  "puff0",
  "puff1",
  "puff2",
  "puff3",
  "spark",
  "star",
  "dot",
  "square",
  "heart",
  "note",
  "bang",
  "sweat",
  "zzz",
  "dots",
  "hand",
  "flash",
] as const;
function smallThings() {
  const p = new Pixels(16 * bits.length, 16);
  const key: Record<string, [number, number]> = {
    w: [R.white, 7],
    s: [R.steam, 6],
    t: [R.steam, 4],
    u: [R.steam, 2.4],
    g: [R.glow, 6],
    G: [R.glow, 4],
    r: [R.signalRed, 4.6],
    R: [R.signalRed, 6],
    k: [R.ink, 1],
    b: [R.navy, 5.4],
    B: [R.navy, 6.8],
    y: [R.glow, 7],
  };
  const at = (name: (typeof bits)[number]) => bits.indexOf(name) * 16;
  for (const [k, r] of [2.6, 4.4, 6, 7.4].entries())
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x - 7.5, y - 7.5);
        if (d > r) continue;
        const light = (-(x - 7.5) * 0.4 - (y - 7.5) * 0.9) / r;
        p.set(k * 16 + x, y, R.steam, Math.round(4.6 + light * 2));
      }
  p.stamp(
    at("spark"),
    0,
    [
      "",
      "",
      "",
      "",
      ".......w",
      ".......w",
      ".......y",
      "....wwyyyww",
      ".......y",
      ".......w",
      ".......w",
    ],
    key,
  );
  p.stamp(
    at("star"),
    0,
    [
      "",
      "",
      ".......y",
      ".......y",
      "......yyy",
      "......yyy",
      "..yyyyyyyyyyy",
      "...ygggggggy",
      "....ygggggy",
      "....ygggggy",
      "...yggyyyggy",
      "...yyy...yyy",
      "..yy.......yy",
    ],
    key,
  );
  p.rect(at("dot") + 7, 7, 2, 2, R.white, 7);
  p.rect(at("square") + 6, 6, 4, 4, R.white, 6);
  p.stamp(
    at("heart"),
    0,
    [
      "",
      "",
      "",
      "...rr...rr",
      "..rRRr.rrrr",
      "..rRrrrrrrr",
      "..rrrrrrrrr",
      "...rrrrrrr",
      "....rrrrr",
      ".....rrr",
      "......r",
    ],
    key,
  );
  p.stamp(
    at("note"),
    0,
    [
      "",
      "",
      "......kkkkkk",
      "......kkkkkk",
      "......k....k",
      "......k....k",
      "......k....k",
      "......k....k",
      "....kkk..kkk",
      "...kkkk.kkkk",
      "...kkk..kkk",
    ],
    key,
  );
  p.stamp(
    at("bang"),
    0,
    [
      "",
      "......rrr",
      "......rrr",
      "......rrr",
      "......rrr",
      "......rrr",
      ".......r",
      ".......r",
      "",
      "......rrr",
      "......rrr",
    ],
    key,
  );
  p.stamp(
    at("sweat"),
    0,
    [
      "",
      "",
      ".......b",
      "......bbb",
      ".....bBbb",
      ".....bBbbb",
      "....bBbbbb",
      "....bbbbbb",
      ".....bbbb",
    ],
    key,
  );
  p.stamp(
    at("zzz"),
    0,
    [
      "",
      "..kkkkk",
      ".....k",
      "....k",
      "...k",
      "..kkkkk",
      ".........kkkk",
      "...........k",
      "..........k",
      ".........kkkk",
    ],
    key,
  );
  p.stamp(
    at("dots"),
    0,
    ["", "", "", "", "", "..kk..kk..kk", "..kk..kk..kk"],
    key,
  );
  p.stamp(
    at("hand"),
    0,
    [
      "",
      ".....k.k.k",
      "....kwkwkwk",
      "....kwkwkwk",
      ".k..kwwwwwk",
      "kwk.kwwwwwk",
      ".kwkkwwwwwk",
      "..kwwwwwwwk",
      "...kwwwwwwk",
      "....kwwwwk",
      ".....kkkk",
    ],
    key,
  );
  p.stamp(
    at("flash"),
    0,
    [
      "",
      ".......yy",
      "......yy",
      ".....yy",
      "....yyyyyy",
      ".......yy",
      "......yy",
      ".....yy",
      "....yy",
      "....y",
    ],
    key,
  );
  return p;
}

/** Scoreboard numerals made of lamps, 21 by 33 each, over their board. */
export const boardCell: [number, number] = [46, 50];
function numerals() {
  const p = new Pixels(21 * 10, 34 + boardCell[1]);
  const segments: Record<string, [number, number, number, number]> = {
    a: [1, 0, 5, 2],
    b: [5, 1, 2, 4],
    c: [5, 6, 2, 4],
    d: [1, 9, 5, 2],
    e: [0, 6, 2, 4],
    f: [0, 1, 2, 4],
    g: [1, 5, 5, 1],
  };
  const lit = [
    "abcdef",
    "bc",
    "abged",
    "abgcd",
    "fgbc",
    "afgcd",
    "afgedc",
    "abc",
    "abcdefg",
    "abcfgd",
  ];
  for (let digit = 0; digit < 10; digit++)
    for (const name of lit[digit] as string) {
      const [sx, sy, w, h] = segments[name] as [number, number, number, number];
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const x = digit * 21 + (sx + i) * 3;
          const y = (sy + j) * 3;
          p.rect(x, y, 2, 2, R.led, 5);
          p.set(x, y, R.led, 6.6);
        }
    }
  const [w, h] = boardCell;
  const y = 34;
  p.rect(8, y, 2, 5, R.iron, 4);
  p.rect(w - 10, y, 2, 5, R.iron, 4);
  p.bevel(0, y + 4, w, h - 4, R.trim, 3.6, 1);
  p.rect(3, y + 7, w - 6, h - 10, R.iron, 5.4);
  p.rect(4, y + 8, w - 8, h - 12, R.ink, 0.6);
  for (let j = 0; j < 12; j++)
    for (let i = 0; i < 12; i++)
      p.rect(6 + i * 3, y + 10 + j * 3, 2, 2, R.led, 0.1);
  return p;
}

export const stationArt = {
  shells,
  engine,
  platform,
  bits: smallThings,
  numerals,
};
