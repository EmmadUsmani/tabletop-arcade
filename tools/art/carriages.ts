import { R } from "../../packages/client/src/world/ramps";
import { Pixels, randomFrom } from "./pixels";

export const wallTile = 176;
export const wallHeight = 264;
/** The glass in each wall tile: x, y, width, height. */
const glass = { x: 24, y: 58, w: 128, h: 104 };

type Look = "card" | "billiard" | "hockey";

function roundedHole(
  p: Pixels,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  base = 0,
) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const cx = Math.max(r - i - 0.5, i + 0.5 - (w - r), 0);
      const cy = Math.max(r - j - 0.5, base ? j + 0.5 - (h - base) : 0, 0);
      if (cx > 0 && cy > 0 && cx * cx + cy * cy > r * r) continue;
      p.set(x + i, y + j, 0, 0);
    }
}

function frame(
  p: Pixels,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  base: number,
  ramp: number,
  tones: number[],
) {
  // Nested outlines, each one a step in from the last.
  for (const [k, tone] of tones.entries()) {
    const g = tones.length - k;
    const W = w + g * 2;
    const H = h + g * 2;
    const rr = r + g;
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const cx = Math.max(rr - i - 0.5, i + 0.5 - (W - rr), 0);
        const cy = Math.max(
          rr - j - 0.5,
          base ? j + 0.5 - (H - base - g) : 0,
          0,
        );
        if (cx > 0 && cy > 0 && cx * cx + cy * cy > rr * rr) continue;
        const top = j < 2;
        const bottom = j > H - 3;
        p.set(
          x - g + i,
          y - g + j,
          ramp,
          tone + (top ? -0.8 : bottom ? 1.4 : 0),
          i < 2 ? 0.7 : i > W - 3 ? -0.7 : 0,
          top ? -0.7 : bottom ? 0.8 : 0,
        );
      }
  }
}

function wood(
  p: Pixels,
  x: number,
  y: number,
  w: number,
  h: number,
  ramp: number,
  tone: number,
  seed: number,
) {
  const random = randomFrom(seed);
  const grain = Array.from({ length: w }, () => random());
  for (let i = 0; i < w; i++)
    for (let j = 0; j < h; j++) {
      const wave =
        Math.sin((j + (grain[i] as number) * 40) * 0.07 + i * 0.9) +
        Math.sin(j * 0.023 + i * 0.4);
      p.set(
        x + i,
        y + j,
        ramp,
        tone + (wave > 1.25 ? -0.8 : wave < -1.4 ? 0.5 : 0),
      );
    }
}

function curtain(
  p: Pixels,
  x: number,
  y: number,
  h: number,
  width: number,
  side: 1 | -1,
) {
  // Gathered at the rail, tied back halfway, then falling straight.
  const tie = Math.round(h * 0.62);
  for (let j = 0; j < h; j++) {
    const above = j < tie;
    const t = above ? j / tie : (j - tie) / (h - tie);
    const reach = above
      ? width * (1 - 0.62 * t * t)
      : width * (0.38 + 0.24 * Math.sqrt(t));
    for (let i = 0; i < reach; i++) {
      const fold = Math.sin(
        (i / reach) * Math.PI * 5.2 + (above ? t * 0.6 : 0),
      );
      const px = side > 0 ? x + i : x - i;
      p.set(
        px,
        y + j,
        R.drape,
        3.6 + fold * 1.35 - (above ? 0 : 0.35) - (i > reach - 2 ? 1 : 0),
        fold * 0.6 * side,
        0.1,
      );
    }
    if (Math.abs(j - tie) < 2)
      for (let i = 0; i < reach + 1; i++)
        p.set(
          side > 0 ? x + i : x - i,
          y + j,
          R.brass,
          j === tie ? 6 : 4,
          0,
          0.4,
        );
  }
}

function sconce(p: Pixels, x: number, y: number, look: Look) {
  // Wall lamp: a brass arm and a little shade that glows.
  p.rect(x - 1, y + 13, 3, 14, R.brass, 4);
  p.rect(x - 3, y + 27, 7, 3, R.brass, 5);
  p.rect(x - 2, y + 30, 5, 2, R.brass, 3);
  const shade = look === "billiard" ? R.signalGreen : R.glow;
  for (let j = 0; j < 14; j++) {
    const half = 4 + j * 0.42;
    for (let i = -Math.floor(half); i <= half; i++)
      p.set(
        x + i,
        y + j,
        shade,
        (look === "billiard" ? 2.4 : 4.6) +
          (j / 14) * 1.8 -
          Math.abs(i / half) * 1.8,
      );
  }
  p.rect(x - 1, y - 2, 3, 2, R.brass, 5);
}

function suitcase(
  p: Pixels,
  x: number,
  base: number,
  w: number,
  h: number,
  ramp: number,
  tone = 4,
) {
  p.bevel(x, base - h, w, h, ramp, tone, 1);
  for (const sx of [x + 3, x + w - 6]) p.rect(sx, base - h, 3, h, R.brass, 4.2);
  p.rect(x + Math.floor(w / 2) - 4, base - h - 2, 8, 1, R.iron, 3);
  p.set(x + Math.floor(w / 2) - 4, base - h - 1, R.iron, 3);
  p.set(x + Math.floor(w / 2) + 3, base - h - 1, R.iron, 3);
  p.line(x + 1, base - h / 2, x + w - 2, base - h / 2, ramp, tone - 1.4);
}

function books(
  p: Pixels,
  x: number,
  y: number,
  w: number,
  h: number,
  random: () => number,
) {
  p.rect(x, y, w, h, R.mahogany, 1);
  let at = x;
  const covers = [
    R.red,
    R.navy,
    R.teal,
    R.mustard,
    R.plum,
    R.green,
    R.rust,
    R.cream,
  ];
  while (at < x + w - 2) {
    const bw = 2 + Math.floor(random() * 3);
    const bh = Math.floor(h * (0.68 + random() * 0.28));
    const cover = covers[Math.floor(random() * covers.length)] as number;
    for (let i = 0; i < bw && at + i < x + w; i++)
      for (let j = 0; j < bh; j++)
        p.set(
          at + i,
          y + h - 1 - j,
          cover,
          3.6 + (i === 0 ? 0.9 : i === bw - 1 ? -1 : 0),
          i === 0 ? -0.5 : 0.4,
          0,
        );
    if (bw > 2)
      p.rect(at + 1, y + h - Math.floor(bh * 0.8), bw - 2, 1, R.brass, 5);
    at += bw + (random() < 0.12 ? 2 : 0);
  }
  for (let i = 0; i < w; i++) p.shade(x + i, y, -1.4);
}

function dado(
  p: Pixels,
  y: number,
  h: number,
  ramp: number,
  inset: number,
  insetTone: number,
) {
  // Panelling below the window line.
  wood(p, 0, y, p.width, h, ramp, 3.1, 7);
  for (let k = 0; k < 4; k++) {
    const x = k * 44 + 5;
    p.bevel(x, y + 12, 34, h - 24, ramp, 2.7, -1);
    for (let j = 2; j < h - 26; j++)
      for (let i = 2; i < 32; i++) p.set(x + i, y + 12 + j, inset, insetTone);
  }
}

function cardWall(tile: number) {
  const p = new Pixels(wallTile, wallHeight);
  const random = randomFrom(31 + tile);
  // Striped paper with a small repeating sprig.
  for (let y = 0; y < wallHeight; y++)
    for (let x = 0; x < wallTile; x++) {
      const stripe = x % 11;
      p.set(x, y, R.wall, stripe === 0 ? 2.3 : stripe === 1 ? 4.1 : 3.2);
      if (
        (x + (Math.floor(y / 22) % 2) * 11) % 22 === 6 &&
        y % 22 > 8 &&
        y % 22 < 13
      )
        p.set(x, y, R.wall, 5);
      if (
        Math.abs(((x + (Math.floor(y / 22) % 2) * 11) % 22) - 6) === 1 &&
        y % 22 === 10
      )
        p.set(x, y, R.wall, 4.7);
    }
  // Coved ceiling and picture rail.
  for (let y = 0; y < 16; y++)
    p.rect(0, y, wallTile, 1, R.cream, 4.6 - (y / 16) * 1.6, 0, -0.5);
  p.rect(0, 14, wallTile, 1, R.brass, 5, 0, 0.6);
  wood(p, 0, 15, wallTile, 7, R.trim, 3.4, 3);
  p.rect(0, 15, wallTile, 1, R.trim, 5, 0, 0.8);
  p.rect(0, 22, wallTile, 1, R.trim, 1, 0, -0.8);
  // Luggage rack.
  suitcase(p, 34 + Math.floor(random() * 6), 46, 34, 17, R.rust, 4);
  if (tile === 0) {
    suitcase(p, 76, 46, 24, 13, R.teal, 3.8);
    p.ellipse(115, 38, 11, 7, R.mustard, 4.4);
    p.rect(104, 40, 23, 2, R.red, 4);
    p.ellipse(115, 44, 17, 2, R.mustard, 3.6);
  } else {
    suitcase(p, 88, 46, 40, 14, R.plum, 4);
    suitcase(p, 94, 32, 28, 9, R.navy, 4.4);
  }
  for (let x = 14; x < wallTile - 12; x += 6) p.rect(x, 43, 1, 4, R.brass, 3.5);
  p.rect(12, 46, wallTile - 24, 2, R.brass, 5.4, 0, 0.6);
  p.rect(12, 42, wallTile - 24, 1, R.brass, 4.6, 0, 0.6);
  for (const x of [14, wallTile - 16])
    for (let k = 0; k < 9; k++) p.rect(x, 46 + k, 2, 1, R.brass, 4 - k * 0.2);
  // Pillar between windows.
  wood(p, 0, 48, 12, 126, R.trim, 3.3, 11);
  wood(p, wallTile - 12, 48, 12, 126, R.trim, 3.3, 12);
  p.rect(12, 56, 1, 112, R.trim, 1.4);
  p.rect(wallTile - 13, 56, 1, 112, R.trim, 1.4);
  frame(
    p,
    glass.x,
    glass.y,
    glass.w,
    glass.h,
    22,
    0,
    R.trim,
    [2.2, 3.4, 4.2, 5.2, 3.6, 1.8],
  );
  roundedHole(p, glass.x, glass.y, glass.w, glass.h, 22);
  curtain(p, glass.x - 4, 57, 112, 25, 1);
  curtain(p, glass.x + glass.w + 3, 57, 112, 25, -1);
  p.rect(14, 54, wallTile - 28, 2, R.brass, 5.6, 0, 0.7);
  for (let x = 20; x < wallTile - 20; x += 7) p.rect(x, 56, 2, 2, R.brass, 4);
  p.ellipse(14, 55, 2, 2, R.brass, 5);
  p.ellipse(wallTile - 15, 55, 2, 2, R.brass, 5);
  // Sill, dado rail and panels.
  p.rect(8, 164, wallTile - 16, 3, R.trim, 5.4, 0, 0.9);
  p.rect(8, 167, wallTile - 16, 3, R.trim, 2.2, 0, -0.6);
  p.rect(0, 174, wallTile, 2, R.brass, 5.2, 0, 0.7);
  dado(p, 176, 88, R.trim, R.wall, 2.6);
  // Half a lamp on each edge meets its neighbour.
  const lamp = new Pixels(24, 40);
  sconce(lamp, 12, 4, "card");
  p.blit(lamp, -12, 92);
  p.blit(lamp, wallTile - 12, 92);
  return p;
}

function billiardWall(tile: number) {
  const p = new Pixels(wallTile, wallHeight);
  const random = randomFrom(90 + tile);
  for (let y = 0; y < wallHeight; y++)
    for (let x = 0; x < wallTile; x++) {
      const u = (x % 16) - 8;
      const v = ((y + (Math.floor(x / 16) % 2) * 8) % 16) - 8;
      const d = Math.abs(u) + Math.abs(v);
      p.set(x, y, R.wall, d === 7 ? 4 : d < 2 ? 4.6 : 3);
    }
  for (let y = 0; y < 14; y++)
    p.rect(0, y, wallTile, 1, R.trim, 2.2 + (y > 8 ? 1 : 0), 0, -0.4);
  p.rect(0, 13, wallTile, 1, R.brass, 5, 0, 0.6);
  p.rect(0, 14, wallTile, 4, R.trim, 4, 0, 0.3);
  p.rect(0, 18, wallTile, 1, R.trim, 1);
  if (tile === 0) {
    // A wide panoramic window.
    frame(p, 18, 40, 140, 120, 5, 5, R.trim, [1.6, 3, 4.4, 5, 3, 1.4]);
    roundedHole(p, 18, 40, 140, 120, 5, 5);
    p.rect(18, 68, 140, 3, R.trim, 3.6, 0, 0.6);
    p.rect(18, 71, 140, 1, R.trim, 1);
    p.rect(87, 40, 2, 28, R.trim, 3);
    curtain(p, 15, 38, 124, 20, 1);
    curtain(p, 160, 38, 124, 20, -1);
    p.rect(8, 34, wallTile - 16, 3, R.brass, 5.2, 0, 0.7);
  } else {
    // Bookcases with a rack of cues between them.
    for (const x of [6, 116]) {
      p.bevel(x, 26, 54, 146, R.trim, 3.4, 1);
      for (let k = 0; k < 5; k++) books(p, x + 4, 30 + k * 28, 46, 25, random);
      for (let k = 1; k < 5; k++)
        p.rect(x + 3, 27 + k * 28, 48, 2, R.trim, 4.6, 0, 0.8);
    }
    p.bevel(68, 58, 40, 112, R.trim, 2.6, -1);
    for (let k = 0; k < 4; k++) {
      const x = 74 + k * 9;
      for (let y = 64; y < 164; y++)
        p.rect(
          x,
          y,
          y < 70 ? 1 : y > 128 ? 3 : 2,
          1,
          y < 67 ? R.paper : y > 128 ? (k % 2 ? R.ink : R.mahogany) : R.honey,
          y > 128 ? 4 : 5.2,
          -0.4,
          0,
        );
      p.rect(x, 126, 3, 2, R.brass, 5.6);
    }
    p.rect(68, 92, 40, 3, R.trim, 4.6, 0, 0.7);
    p.rect(66, 164, 44, 4, R.trim, 4.6, 0, 0.7);
    // Portrait of a very serious goose.
    p.bevel(74, 26, 28, 28, R.brass, 5, 1);
    p.rect(77, 29, 22, 22, R.teal, 2.6);
    p.ellipse(88, 50, 8, 5, R.snow, 4.6);
    p.rect(86, 36, 4, 12, R.snow, 5);
    p.ellipse(88, 35, 4, 3, R.snow, 5.2);
    p.rect(91, 35, 4, 2, R.mustard, 5);
    p.set(89, 34, R.eye, 1);
    p.rect(0, 0, 0, 0, R.trim, 0);
  }
  p.rect(0, 172, wallTile, 3, R.brass, 4.8, 0, 0.7);
  dado(p, 175, 89, R.trim, R.trim, 2.2);
  if (tile === 0) {
    const lamp = new Pixels(24, 40);
    sconce(lamp, 12, 4, "billiard");
    p.blit(lamp, -12, 84);
    p.blit(lamp, wallTile - 12, 84);
  }
  return p;
}

function hockeyWall() {
  const p = new Pixels(wallTile, wallHeight);
  p.rect(0, 0, wallTile, wallHeight, R.wall, 4.2);
  for (let y = 0; y < 26; y++)
    p.rect(0, y, wallTile, 1, R.cream, 5.4 - y * 0.05, 0, -0.5);
  p.rect(0, 26, wallTile, 2, R.iron, 6, 0, 0.6);
  // Racing stripes run the whole length of the car.
  const stripes: [number, number, number][] = [
    [170, 12, R.trim],
    [184, 7, R.mustard],
    [193, 4, R.drape],
  ];
  for (const [y, h, ramp] of stripes) {
    p.rect(0, y, wallTile, h, ramp, 4.4);
    p.rect(0, y, wallTile, 1, ramp, 5.6, 0, 0.6);
  }
  p.rect(0, 206, wallTile, 58, R.drape, 2.8);
  for (let x = 0; x < wallTile; x += 44)
    p.bevel(x + 3, 212, 38, 46, R.drape, 2.6, 1);
  p.rect(0, 204, wallTile, 2, R.iron, 6, 0, 0.7);
  frame(p, 16, 44, 144, 110, 26, 26, R.iron, [2, 5.6, 6.4, 4.4, 2]);
  frame(p, 16, 44, 144, 110, 26, 26, R.trim, [2.2, 3.4]);
  roundedHole(p, 16, 44, 144, 110, 26, 26);
  // Seams, rivets and strap rail.
  p.rect(0, 28, 1, 176, R.wall, 2.8);
  p.rect(1, 28, 1, 176, R.wall, 5);
  for (let y = 36; y < 160; y += 12) {
    p.set(5, y, R.iron, 5);
    p.set(5, y + 1, R.iron, 2);
    p.set(wallTile - 5, y, R.iron, 5);
    p.set(wallTile - 5, y + 1, R.iron, 2);
  }
  return p;
}

/** Both wall tiles side by side. */
function wallPair(a: Pixels, b: Pixels) {
  const p = new Pixels(wallTile * 2, wallHeight);
  p.blit(a, 0, 0);
  p.blit(b, wallTile, 0);
  return p;
}

export const endWidth = 480;
/** The wall at the end of the car, seen straight on behind the hockey table. */
function hockeyEnd() {
  const p = new Pixels(endWidth, wallHeight);
  p.rect(0, 0, endWidth, wallHeight, R.wall, 4);
  for (let y = 0; y < 26; y++)
    p.rect(0, y, endWidth, 1, R.cream, 5.2 - y * 0.05, 0, -0.5);
  p.rect(0, 26, endWidth, 2, R.iron, 6, 0, 0.6);
  for (const [y, h, ramp] of [
    [170, 12, R.trim],
    [184, 7, R.mustard],
    [193, 4, R.drape],
  ] as const) {
    p.rect(0, y, endWidth, h, ramp, 4.2);
    p.rect(0, y, endWidth, 1, ramp, 5.4, 0, 0.6);
  }
  p.rect(0, 206, endWidth, 58, R.drape, 2.6);
  p.rect(0, 204, endWidth, 2, R.iron, 6, 0, 0.7);
  const cx = endWidth / 2;
  // Sliding doors with porthole windows.
  p.bevel(cx - 56, 64, 112, 200, R.iron, 3.4, 1);
  for (const x of [cx - 50, cx + 2]) {
    p.bevel(x, 70, 48, 194, R.trim, 4.2, 1);
    p.ellipse(x + 24, 108, 17, 24, R.iron, 5.4);
    p.ellipse(x + 24, 108, 14, 21, R.navy, 2.2);
    p.line(x + 14, 116, x + 24, 96, R.navy, 4.6);
    p.line(x + 17, 118, x + 29, 95, R.navy, 4.2);
    p.rect(x + (x < cx ? 40 : 4), 146, 3, 18, R.iron, 6);
  }
  // Travel posters.
  poster(p, cx - 136, 60, "sea");
  poster(p, cx + 82, 60, "peak");
  return p;
}

function poster(p: Pixels, x: number, y: number, kind: "sea" | "peak") {
  p.bevel(x - 2, y - 2, 58, 82, R.iron, 5, 1);
  p.rect(x, y, 54, 78, R.cream, 5.6);
  for (let j = 0; j < 50; j++)
    p.rect(
      x + 3,
      y + 3 + j,
      48,
      1,
      kind === "sea" ? R.mustard : R.pink,
      5.6 - j * 0.03,
    );
  if (kind === "sea") {
    p.ellipse(x + 34, y + 20, 9, 9, R.red, 4.6);
    p.rect(x + 3, y + 32, 48, 21, R.teal, 3.8);
    for (let k = 0; k < 9; k++)
      p.rect(x + 6 + ((k * 17) % 38), y + 35 + k * 2, 7, 1, R.teal, 6);
    p.line(x + 16, y + 14, x + 16, y + 36, R.mahogany, 3);
    for (let k = 0; k < 18; k++)
      p.rect(x + 17, y + 15 + k, Math.floor(k * 0.7), 1, R.paper, 6);
    p.rect(x + 9, y + 36, 17, 3, R.red, 3);
  } else {
    for (let k = 0; k < 40; k++) {
      p.rect(
        x + 27 - Math.floor(k * 0.55),
        y + 13 + k,
        Math.floor(k * 1.1) + 1,
        1,
        k < 12 ? R.paper : R.navy,
        k < 12 ? 6 : 3.4,
      );
      p.rect(
        x + 27,
        y + 13 + k,
        Math.floor(k * 0.55) + 1,
        1,
        k < 10 ? R.paper : R.navy,
        k < 10 ? 4.6 : 2.4,
      );
    }
    p.rect(x + 3, y + 47, 48, 6, R.green, 3.4);
  }
  p.rect(x + 8, y + 58, 38, 5, R.ink, 2.4);
  p.rect(x + 14, y + 67, 26, 3, kind === "sea" ? R.teal : R.red, 3.6);
}

/** Floor tiles, 64 square. */
function floors() {
  const p = new Pixels(64 * 3, 64);
  // Card car: a figured carpet.
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const d = Math.abs((x % 32) - 16) + Math.abs((y % 32) - 16);
      p.set(
        x,
        y,
        R.carpet,
        d === 15 ? 5 : d < 4 ? 5.4 : d < 9 && d > 6 ? 2.4 : 3.4,
      );
    }
  // Billiard car: herringbone boards.
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const flip = Math.floor(x / 16) % 2;
      const v = (y + (flip ? 16 - (x % 16) : x % 16)) % 16;
      p.set(
        64 + x,
        y,
        R.trim,
        v === 0 || x % 16 === 0
          ? 1.6
          : 3 +
              ((Math.floor((y + (flip ? 16 - (x % 16) : x % 16)) / 16) + flip) %
                3) *
                0.7,
      );
    }
  // Hockey car: speckled lino in big checks.
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const check = (Math.floor(x / 32) + Math.floor(y / 32)) % 2;
      p.set(128 + x, y, R.carpet, check ? 2.6 : 3.8);
    }
  return p;
}

/** The three pendant lamps, hung from the top of the picture. */
export const lampCell: [number, number] = [150, 96];
function lamps() {
  const [w, h] = lampCell;
  const p = new Pixels(w * 3, h);
  const shade = (
    cell: number,
    top: number,
    bottom: number,
    y0: number,
    y1: number,
    ramp: number,
    tone: number,
    curve: number,
  ) => {
    const cx = cell * w + w / 2;
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / (y1 - y0);
      const half = top + (bottom - top) * t ** curve;
      for (let x = -Math.floor(half); x <= half; x++) {
        const u = x / half;
        p.set(
          cx + x,
          y,
          ramp,
          tone +
            (u < -0.25 && u > -0.6 ? 1.7 : 0) -
            Math.abs(u) ** 3 * 2 -
            t * 0.4,
          u * 0.8,
          0.5 - t * 0.6,
        );
      }
    }
  };
  for (let cell = 0; cell < 3; cell++) {
    const cx = cell * w + w / 2;
    p.rect(cx - 1, 0, 2, 44, R.brass, 3.6);
    p.set(cx, 20, R.brass, 6);
  }
  // Card car: pleated fabric with a fringe.
  shade(0, 22, 50, 44, 76, R.drape, 4.2, 0.8);
  {
    const cx = w / 2;
    for (let x = -50; x <= 50; x += 1) {
      p.set(cx + x, 76, R.brass, 5.6);
      p.set(cx + x, 77, R.brass, 4);
      if (x % 3 === 0) p.rect(cx + x, 78, 1, 4, R.brass, 5);
    }
    for (let x = -46; x <= 46; x += 8)
      for (let y = 47; y < 76; y++)
        if (p.ramp(cx + Math.round(x * (0.5 + 0.5 * ((y - 44) / 32))), y))
          p.shade(cx + Math.round(x * (0.5 + 0.5 * ((y - 44) / 32))), y, -1);
    p.rect(cx - 22, 42, 45, 2, R.brass, 5);
  }
  // Billiard car: a brass bar with green glass.
  {
    const cx = w + w / 2;
    p.rect(cx - 70, 44, 141, 3, R.brass, 5.4, 0, 0.6);
    p.rect(cx - 70, 47, 141, 1, R.brass, 2.4);
    for (const x of [-48, 0, 48]) {
      p.rect(cx + x - 2, 47, 5, 5, R.brass, 4.6);
      for (let y = 0; y < 22; y++) {
        const half = 5 + 17 * Math.sin((Math.PI / 2) * ((y + 1) / 22)) ** 0.9;
        for (let i = -Math.floor(half); i <= half; i++) {
          const u = i / half;
          p.set(
            cx + x + i,
            52 + y,
            R.signalGreen,
            2.6 +
              (u < -0.2 && u > -0.5 ? 2 : 0) -
              Math.abs(u) ** 2 * 1.6 +
              (y / 22) * 1.4,
          );
        }
      }
      for (let i = -21; i <= 21; i++)
        p.set(cx + x + i, 74, R.glow, 6.4 - Math.abs(i / 21) * 1.5);
      for (let i = -6; i <= 6; i++) p.set(cx + x + i, 75, R.glow, 7);
      for (let i = -4; i <= 4; i++) p.set(cx + x + i, 76, R.glow, 6);
    }
  }
  // Hockey car: a spun-metal dish.
  shade(2, 8, 54, 40, 66, R.trim, 4.6, 0.55);
  {
    const cx = 2 * w + w / 2;
    for (let i = -54; i <= 54; i++) p.set(cx + i, 66, R.iron, 6);
    for (let i = -50; i <= 50; i++)
      p.set(cx + i, 67, R.glow, 6.2 - Math.abs(i / 50) * 1.6);
    p.rect(cx - 8, 36, 17, 4, R.iron, 5, 0, 0.6);
  }
  const cx = w / 2;
  for (let i = -40; i <= 40; i++)
    if (i % 3) p.set(cx + i, 78, R.glow, 6 - Math.abs(i / 40) * 2);
  return p;
}

export const carriageArt = {
  "wall-card": () => wallPair(cardWall(0), cardWall(1)),
  "wall-billiard": () => wallPair(billiardWall(0), billiardWall(1)),
  "wall-hockey": () => wallPair(hockeyWall(), hockeyWall()),
  "end-hockey": hockeyEnd,
  floors,
  lamps,
};
