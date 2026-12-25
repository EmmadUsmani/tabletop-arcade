import { R } from "../../packages/client/src/world/ramps";
import { Pixels, randomFrom } from "./pixels";

/** Four strips of scenery that repeat along the line, farthest first. */
export const stripWidth = 2048;
export const stripHeight = 128;
export type Strips = "clouds" | "far" | "mid" | "near";
const rows: Record<Strips, number> = { clouds: 0, far: 1, mid: 2, near: 3 };

const wrap = (x: number) => ((x % stripWidth) + stripWidth) % stripWidth;

/** Smooth noise that repeats after one strip. */
function noise(seed: number, cells: number) {
  const random = randomFrom(seed);
  const values = Array.from({ length: cells }, () => random());
  return (x: number) => {
    const at = (wrap(x) / stripWidth) * cells;
    const i = Math.floor(at);
    const f = at - i;
    const s = f * f * (3 - 2 * f);
    const a = values[i % cells] as number;
    return a + ((values[(i + 1) % cells] as number) - a) * s;
  };
}

/** Straight-edged noise, for crags. */
function crag(seed: number, cells: number) {
  const random = randomFrom(seed);
  const values = Array.from({ length: cells }, () => random());
  return (x: number) => {
    const at = (wrap(x) / stripWidth) * cells;
    const i = Math.floor(at);
    const a = values[i % cells] as number;
    return a + ((values[(i + 1) % cells] as number) - a) * (at - i);
  };
}

const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dither = (x: number, y: number) =>
  ((bayer[(y & 3) * 4 + (x & 3)] as number) + 0.5) / 16 - 0.5;

class Strip {
  constructor(
    readonly p: Pixels,
    readonly top: number,
  ) {}
  set(x: number, y: number, ramp: number, tone: number) {
    y = Math.round(y);
    if (y < 0 || y >= stripHeight) return;
    // Outdoor tones are dithered here, once, so they stay put as they scroll.
    this.p.set(
      wrap(Math.round(x)),
      this.top + y,
      ramp,
      Math.round(Math.min(7, Math.max(0, tone + dither(x, y) * 0.9))),
    );
  }
  flat(x: number, y: number, ramp: number, tone: number) {
    y = Math.round(y);
    if (y < 0 || y >= stripHeight) return;
    this.p.set(wrap(Math.round(x)), this.top + y, ramp, tone);
  }
  rect(x: number, y: number, w: number, h: number, ramp: number, tone: number) {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) this.flat(x + i, y + j, ramp, tone);
  }
  has(x: number, y: number) {
    return y >= 0 && y < stripHeight && this.p.ramp(wrap(x), this.top + y) > 0;
  }

  land(
    height: (x: number) => number,
    ramp: number,
    tone: (x: number, depth: number) => number,
  ) {
    const line = Array.from({ length: stripWidth }, (_, x) =>
      Math.round(stripHeight - height(x)),
    );
    for (let x = 0; x < stripWidth; x++)
      for (let y = line[x] as number; y < stripHeight; y++)
        this.set(x, y, ramp, tone(x, y - (line[x] as number)));
    return (x: number) => line[wrap(Math.round(x))] as number;
  }

  /** One mountain with a lit side, a shaded side and a wandering ridge between. */
  peak(cx: number, height: number, half: number, seed: number, snow: number) {
    const edge = crag(seed, 220);
    const rough = noise(seed + 1, 90);
    const spur = crag(seed + 2, 160);
    for (let i = -half; i <= half; i++) {
      const u = Math.abs(i) / half;
      const top =
        height * (1 - u) ** 1.12 +
        (edge(cx + i) - 0.5) * height * 0.16 * Math.min(1, u * 5) +
        rough(cx + i) * 5;
      for (let y = Math.round(stripHeight - top); y < stripHeight; y++) {
        const d = y - (stripHeight - height);
        const ridge =
          Math.sin(d * 0.21 + seed) * 2.5 +
          Math.sin(d * 0.077 + seed * 2) * 6 +
          d * 0.12;
        const lit = i < ridge;
        const crease = spur(cx + i * 1.7 + (lit ? d * 1.6 : -d * 1.6)) > 0.62;
        const cap =
          snow && d < snow + (spur(cx + i * 2.2) - 0.5) * 22 + (lit ? 4 : -5);
        this.set(
          cx + i,
          y,
          R.far,
          (cap ? (lit ? 7 : 4.4) : lit ? 3.9 : 1.7) -
            (crease ? 0.9 : 0) +
            d * 0.012,
        );
      }
    }
  }

  /** A round tree or bush built from lit clumps. */
  tree(
    x: number,
    base: number,
    size: number,
    random: () => number,
    ramp: number = R.leaf,
    lift = 0,
  ) {
    const trunk = Math.round(size * 0.35);
    for (let j = 0; j < trunk; j++) this.flat(x, base - j, ramp, 1);
    if (size > 16)
      for (let j = 0; j < trunk; j++) this.flat(x + 1, base - j, ramp, 0);
    const clumps = 5 + Math.floor(size / 5);
    for (let k = 0; k < clumps; k++) {
      const angle = random() * Math.PI * 2;
      const reach = random() * size * 0.34;
      const cx = x + Math.cos(angle) * reach * 1.1;
      const cy = base - trunk - size * 0.42 + Math.sin(angle) * reach * 0.9;
      const r = size * (0.2 + random() * 0.14);
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) {
          if (i * i + j * j > r * r + 0.4) continue;
          const light = (-i * 0.5 - j * 0.85) / r;
          this.set(cx + i, cy + j, ramp, 3 + lift + light * 2.4);
        }
    }
  }

  pine(
    x: number,
    base: number,
    size: number,
    ramp: number = R.leaf,
    lift = 0,
    snow = 0,
  ) {
    for (let j = 0; j < size; j++) {
      const t = j / size;
      const tier = (t * 5.5) % 1;
      const half = Math.max(
        0.5,
        size * 0.24 * (0.18 + t * 0.95) * (0.55 + tier * 0.6),
      );
      for (let i = -Math.floor(half); i <= half; i++)
        this.set(
          x + i,
          base - size + j,
          ramp,
          2.4 +
            lift -
            (i / half) * 1.5 -
            tier * 1.5 +
            (tier < 0.3 && i < half * 0.5 ? snow : 0),
        );
    }
    this.flat(x, base, ramp, 0.6);
  }

  house(
    x: number,
    base: number,
    w: number,
    h: number,
    random: () => number,
    tall = false,
  ) {
    const roof = Math.round(w * (tall ? 0.8 : 0.42));
    this.rect(x, base - h, w, h + 3, R.stone, 3.4);
    this.rect(
      x,
      base - h,
      Math.max(1, Math.round(w * 0.3)),
      h + 3,
      R.stone,
      4.8,
    );
    for (let j = 0; j < roof; j++) {
      const inset = Math.round((j / roof) * (w / 2 + 0.5));
      for (let i = inset - 1; i < w - inset + 1; i++)
        this.flat(x + i, base - h - 1 - j, R.roof, i < w * 0.45 ? 4.6 : 3);
    }
    if (!tall && random() < 0.7)
      this.rect(
        x + Math.round(w * 0.7),
        base - h - roof - 1,
        2,
        Math.max(3, roof - 1),
        R.stone,
        2.6,
      );
    for (let wx = x + 2; wx < x + w - 2; wx += 4)
      for (let wy = base - h + 2; wy < base - 2; wy += 5)
        if (random() < 0.62) this.rect(wx, wy, 2, 2, R.lit, 4 + random() * 2.4);
  }
}

function clouds(s: Strip, seed: number, count: number, thick: number) {
  const random = randomFrom(seed);
  for (let k = 0; k < count; k++) {
    const x = random() * stripWidth;
    const base = 26 + random() * 66;
    const w = (24 + random() * 74) * (0.5 + base / 120);
    const puffs = Math.round(w / 5);
    for (let i = 0; i < puffs; i++) {
      const u = (i / Math.max(1, puffs - 1)) * 2 - 1;
      const r = (1 - u * u) * w * 0.15 * thick * (0.55 + random() * 0.6) + 2.2;
      const cx = x + (u * w) / 2 + random() * 4;
      const cy = base - r * 0.5 - random() * r * 0.3;
      for (let j = -Math.ceil(r); j <= r; j++)
        for (let q = -Math.ceil(r); q <= r; q++) {
          if (q * q + j * j > r * r || cy + j > base) continue;
          s.set(
            cx + q,
            cy + j,
            R.cloud,
            3.6 + ((-j * 0.95 - q * 0.35) / r) * 2.6,
          );
        }
    }
    for (let i = -w * 0.62; i < w * 0.62; i++)
      if (Math.abs(i) < w * 0.5 || (Math.floor(i) & 3) < 2)
        s.set(x + i, base, R.cloud, 1.8);
  }
}

function strips(paint: Record<Strips, (s: Strip) => void>) {
  const p = new Pixels(stripWidth, stripHeight * 4);
  for (const [name, row] of Object.entries(rows))
    paint[name as Strips](new Strip(p, row * stripHeight));
  return p;
}

/** Card car: farmland and villages. */
function downs() {
  return strips({
    clouds: (s) => clouds(s, 11, 26, 1),
    far: (s) => {
      const a = noise(1, 9);
      const b = noise(2, 31);
      const c = crag(3, 120);
      const height = (x: number) => 52 + a(x) * 30 + b(x) * 14 + c(x) * 3;
      const random = randomFrom(18);
      for (let k = 0; k < 11; k++) {
        const h = 62 + random() * 32;
        s.peak(
          ((k + random() * 0.8) / 11) * stripWidth,
          h,
          h * (1.7 + random() * 0.7),
          500 + k * 7,
          0,
        );
      }
      s.land(
        (x) => height(x) * 0.78,
        R.far,
        (_, d) => 6.4 - d * 0.06,
      );
    },
    mid: (s) => {
      const random = randomFrom(40);
      const back = noise(5, 13);
      s.land(
        (x) => 40 + back(x) * 24,
        R.mid,
        (_, d) => 4.4 - d * 0.1,
      );
      const front = noise(6, 17);
      const line = s.land(
        (x) => 26 + front(x) * 20,
        R.mid,
        (x, d) => 6 - d * 0.12 - (Math.floor((x + d * 3) / 26) % 2) * 0.9,
      );
      for (let k = 0; k < 90; k++) {
        const x = random() * stripWidth;
        s.tree(
          x,
          line(x) + 3 + random() * 12,
          5 + random() * 6,
          random,
          R.near,
          -1.2,
        );
      }
      // Villages gather round a church.
      for (const cx of [250, 900, 1530]) {
        s.house(cx - 4, line(cx) + 5, 9, 24, random, true);
        for (let k = 0; k < 9; k++) {
          const x = cx + (k - 4.5) * 17 + random() * 8;
          if (Math.abs(x - cx) < 9) continue;
          s.house(
            x,
            line(x) + 5 + random() * 4,
            11 + random() * 6,
            7 + random() * 5,
            random,
          );
        }
      }
      // A windmill stands on its own.
      const wx = 1240;
      const wy = line(wx) + 2;
      for (let j = 0; j < 20; j++)
        s.rect(
          wx - 3 - Math.floor(j / 7),
          wy - 20 + j,
          7 + Math.floor(j / 7) * 2,
          1,
          R.stone,
          4,
        );
      for (let r = 2; r < 15; r++)
        for (const a of [0.5, 2.07, 3.64, 5.21])
          s.rect(
            wx + Math.cos(a) * r,
            wy - 20 + Math.sin(a) * r,
            2,
            1,
            R.stone,
            6,
          );
    },
    near: (s) => {
      const random = randomFrom(77);
      const n = noise(9, 23);
      const line = s.land(
        (x) => 15 + n(x) * 9,
        R.near,
        (x, d) => 5 - d * 0.13 + (Math.floor((x - d * 2) / 9) % 2) * 0.55,
      );
      for (const cluster of [90, 380, 620, 840, 1100, 1420, 1700, 1930]) {
        const count = 2 + Math.floor(random() * 5);
        for (let k = 0; k < count; k++) {
          const x = cluster + (random() - 0.5) * 120;
          s.tree(x, line(x) + 3, 26 + random() * 34, random);
        }
      }
      for (let x = 0; x < stripWidth; x += 3 + random() * 9)
        if (random() < 0.75)
          s.tree(x, line(x) + 5, 7 + random() * 8, random, R.leaf, -0.6);
      for (let x = 460; x < 610; x += 9) {
        s.rect(x, line(x) - 5, 2, 9, R.stone, 5);
        s.rect(x, line(x) - 3, 9, 1, R.stone, 4.4);
        s.rect(x, line(x), 9, 1, R.stone, 3.6);
      }
      telegraph(s, line, 128);
    },
  });
}

function telegraph(s: Strip, line: (x: number) => number, gap: number) {
  for (let x = 30; x < stripWidth; x += gap) {
    const base = line(x) + 5;
    s.rect(x, base - 66, 2, 70, R.track, 2);
    s.rect(x - 7, base - 62, 16, 2, R.track, 2.6);
    s.rect(x - 5, base - 56, 12, 1, R.track, 2);
    for (const i of [-6, 7]) s.flat(x + i, base - 63, R.track, 6);
    const next = line(x + gap) + 5;
    for (let i = 0; i < gap; i++) {
      const t = i / gap;
      const sag = 9 * (1 - (2 * t - 1) ** 2);
      s.flat(x + i + 7, base + (next - base) * t - 63 + sag, R.track, 1.6);
      s.flat(
        x + i - 6,
        base + (next - base) * t - 61 + sag * 0.9,
        R.track,
        1.6,
      );
    }
  }
}

/** Billiard car: a cold lake under snowy mountains. */
function highlands() {
  return strips({
    clouds: (s) => clouds(s, 23, 14, 0.55),
    far: (s) => {
      const random = randomFrom(212);
      s.land(
        () => 34,
        R.far,
        () => 2.4,
      );
      for (const [count, low, high] of [
        [17, 62, 96],
        [15, 40, 64],
      ] as const)
        for (let k = 0; k < count; k++) {
          const height = low + random() * (high - low);
          s.peak(
            ((k + random() * 0.7) / count) * stripWidth,
            height,
            height * (1.05 + random() * 0.5),
            300 + k + count * 40,
            height * 0.4,
          );
        }
    },
    mid: (s) => {
      const random = randomFrom(61);
      const n = noise(31, 15);
      const line = s.land(
        (x) => 34 + n(x) * 15,
        R.mid,
        () => 3,
      );
      for (let k = 0; k < 520; k++) {
        const x = random() * stripWidth;
        s.pine(
          x,
          line(x) + 2 + random() * 7,
          9 + random() * 11,
          R.mid,
          0.6,
          1.6,
        );
      }
      // The lake, with broken reflections.
      for (let y = stripHeight - 27; y < stripHeight; y++)
        for (let x = 0; x < stripWidth; x++) {
          const depth = y - (stripHeight - 27);
          const ripple =
            Math.sin(x * 0.045 + y * 2.1) + Math.sin(x * 0.11 - y * 1.3);
          s.set(
            x,
            y,
            R.water,
            2.6 + (ripple > 1.35 ? 2.6 : ripple < -1.3 ? -1 : 0) - depth * 0.03,
          );
        }
    },
    near: (s) => {
      const random = randomFrom(78);
      const n = noise(35, 27);
      const line = s.land(
        (x) => 9 + n(x) * 11,
        R.near,
        (_, d) => (d < 2 ? 6 : 3.6 - d * 0.1),
      );
      for (const cluster of [120, 330, 700, 980, 1210, 1580, 1850]) {
        const count = 3 + Math.floor(random() * 6);
        for (let k = 0; k < count; k++) {
          const x = cluster + (random() - 0.5) * 150;
          s.pine(x, line(x) + 5, 40 + random() * 52, R.leaf, 0.4, 2);
        }
      }
      for (const x of [520, 1420]) s.house(x, line(x) + 3, 30, 14, random);
      for (let x = 0; x < stripWidth; x += 20 + random() * 60) {
        const r = 2 + random() * 5;
        for (let j = 0; j < r; j++)
          for (let i = -r * 1.4; i < r * 1.4; i++)
            if ((i / (r * 1.4)) ** 2 + (j / r) ** 2 < 1)
              s.set(
                x + i,
                line(x) + 2 - j,
                R.stone,
                2.6 + (j / r) * 3 - i * 0.12,
              );
      }
    },
  });
}

function palm(
  s: Strip,
  x: number,
  base: number,
  size: number,
  random: () => number,
) {
  const lean = (random() - 0.5) * 0.5;
  let tx = x;
  let ty = base;
  for (let j = 0; j < size; j++) {
    tx = x + lean * j * (j / size);
    ty = base - j;
    s.rect(tx, ty, size > 40 ? 3 : 2, 1, R.roof, j % 5 === 0 ? 2 : 4.4);
  }
  for (let k = 0; k < 9; k++) {
    const a = (k / 8) * Math.PI * 1.15 + Math.PI * 0.92;
    const reach = size * (0.36 + random() * 0.1);
    for (let r = 0; r < reach; r++) {
      const t = r / reach;
      const fx = tx + Math.cos(a) * r;
      const fy = ty + Math.sin(a) * r * 0.7 + t * t * reach * 0.62;
      const leaf = 1 + Math.sin(t * Math.PI) * size * 0.06;
      for (let j = 0; j < leaf; j++)
        s.set(fx, fy + j, R.leaf, 5.2 - j * 1.3 - t);
    }
  }
}

/** Hockey car: the coast on a bright day. */
function riviera() {
  return strips({
    clouds: (s) => clouds(s, 45, 20, 1.3),
    far: (s) => {
      const random = randomFrom(9);
      const a = noise(51, 7);
      const b = noise(52, 40);
      // Headlands rise out of the sea.
      s.land(
        (x) => Math.max(0, 34 + (a(x) - 0.42) * 90 + b(x) * 9),
        R.far,
        (_, d) => 5 - d * 0.07,
      );
      for (let y = stripHeight - 46; y < stripHeight; y++)
        for (let x = 0; x < stripWidth; x++) {
          const d = y - (stripHeight - 46);
          const wave =
            Math.sin(x * (0.16 - d * 0.0022) + y * 2.7) +
            Math.sin(x * 0.043 + y * 1.7);
          s.set(
            x,
            y,
            R.water,
            3 +
              d * 0.025 +
              (wave > 1.5 - d * 0.004 ? 3 : 0) -
              (d === 0 ? 1.4 : 0),
          );
        }
      for (let k = 0; k < 9; k++) {
        const x = 90 + k * 226 + random() * 70;
        const y = stripHeight - 40 + random() * 10;
        const h = 11 + random() * 8;
        for (let j = 0; j < h; j++) {
          s.rect(
            x + 1,
            y - j,
            Math.round((1 - j / h) * h * 0.62),
            1,
            R.cloud,
            7,
          );
          s.rect(
            x - Math.round((1 - j / h) * h * 0.36) - 1,
            y - j * 0.8,
            Math.round((1 - j / h) * h * 0.36),
            1,
            R.roof,
            5,
          );
        }
        s.rect(x - 5, y + 1, 12, 2, R.stone, 6);
      }
    },
    mid: (s) => {
      const random = randomFrom(65);
      const n = noise(55, 11);
      const hill = (x: number) => 14 + Math.max(0, n(x) - 0.35) * 74;
      const line = s.land(
        hill,
        R.mid,
        (x, d) => 5.2 - d * 0.06 - (n(x) < 0.38 ? 1 : 0),
      );
      for (let k = 0; k < 120; k++) {
        const x = random() * stripWidth;
        if (hill(x) > 20)
          s.tree(
            x,
            line(x) + 4 + random() * 14,
            6 + random() * 9,
            random,
            R.near,
            -0.8,
          );
      }
      // White villas climb the slopes.
      for (let k = 0; k < 46; k++) {
        const x = random() * stripWidth;
        const h = hill(x);
        if (h < 24) continue;
        const y = line(x) + 6 + random() * (h - 20);
        const w = 9 + random() * 8;
        s.rect(x, y - 7, w, 9, R.stone, 6.4);
        s.rect(x + w * 0.65, y - 7, w * 0.35, 9, R.stone, 4.6);
        s.rect(x - 1, y - 9, w + 2, 2, R.roof, 4.8);
        for (let wx = 2; wx < w - 2; wx += 4)
          s.rect(x + wx, y - 4, 2, 3, R.lit, 2);
      }
      // The lighthouse.
      const lx = 700;
      const ly = line(lx) + 3;
      for (let j = 0; j < 44; j++)
        s.rect(
          lx - 3 - Math.floor(j / 16),
          ly - 44 + j,
          7 + Math.floor(j / 16) * 2,
          1,
          Math.floor(j / 9) % 2 ? R.roof : R.stone,
          Math.floor(j / 9) % 2 ? 4.4 : 6.4,
        );
      s.rect(lx - 4, ly - 52, 9, 7, R.lit, 5);
      s.rect(lx - 5, ly - 54, 11, 3, R.roof, 3.6);
    },
    near: (s) => {
      const random = randomFrom(79);
      const n = noise(59, 19);
      const line = s.land(
        (x) => 10 + n(x) * 7,
        R.sand,
        (_, d) => 5.6 - d * 0.1,
      );
      for (const cluster of [140, 420, 760, 1080, 1360, 1660, 1900]) {
        const count = 1 + Math.floor(random() * 3);
        for (let k = 0; k < count; k++) {
          const x = cluster + (random() - 0.5) * 110;
          palm(s, x, line(x) + 4, 42 + random() * 36, random);
        }
      }
      // Beach huts and parasols.
      for (const start of [520, 1210, 1770])
        for (let k = 0; k < 4; k++) {
          const x = start + k * 21;
          const y = line(x) + 3;
          const colors = [R.roof, R.water, R.leaf, R.sand] as const;
          const c = colors[k % 4] as number;
          for (let i = 0; i < 15; i++)
            s.rect(
              x + i,
              y - 17,
              1,
              17,
              i % 4 < 2 ? c : R.cloud,
              i % 4 < 2 ? 4.4 : 7,
            );
          for (let j = 0; j < 8; j++)
            s.rect(x - 1 + j, y - 18 - j, 17 - j * 2, 1, c, 3);
          s.rect(x + 5, y - 11, 5, 11, R.track, 1.6);
        }
      for (let x = 30; x < stripWidth; x += 50 + random() * 110) {
        const y = line(x) + 2;
        const r = 9 + random() * 4;
        s.rect(x, y - 15, 1, 15, R.track, 4);
        for (let i = -r; i <= r; i++) {
          const h = Math.sqrt(1 - (i / (r + 0.5)) ** 2) * r * 0.62;
          for (let j = 0; j < h; j++)
            s.flat(
              x + i,
              y - 14 - j,
              Math.floor((i + r) / 5) % 2 ? R.cloud : R.roof,
              5.4 - j * 0.05,
            );
        }
      }
      for (let x = 0; x < stripWidth; x += 4 + random() * 14)
        if (random() < 0.5)
          for (let j = 0; j < 3 + random() * 5; j++)
            s.flat(x + ((j * 7) % 3) - 1, line(x) + 2 - j, R.leaf, 4);
    },
  });
}

export const countryArt = { downs, highlands, riviera };
