import { writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

/**
 * An indexed drawing surface. Each pixel holds a ramp, a tone from 0 to 7 (in
 * 32nds of a tone) and a surface normal, so the game can light the art live.
 */
export class Pixels {
  readonly data: Uint8Array;
  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.data = new Uint8Array(width * height * 3);
  }

  set(x: number, y: number, ramp: number, tone: number, nx = 0, ny = 0) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const at = (y * this.width + x) * 3;
    this.data[at] = ramp;
    this.data[at + 1] = Math.round(Math.min(7, Math.max(0, tone)) * 32);
    this.data[at + 2] = packNormal(nx, ny);
  }

  ramp(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return 0;
    return this.data[(y * this.width + x) * 3] as number;
  }

  tone(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return 0;
    return (this.data[(y * this.width + x) * 3 + 1] as number) / 32;
  }

  /** Changes only the tone, keeping the material and the normal. */
  shade(x: number, y: number, change: number) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const at = (y * this.width + x) * 3 + 1;
    this.data[at] = Math.min(
      224,
      Math.max(0, (this.data[at] as number) + Math.round(change * 32)),
    );
  }

  rect(
    x: number,
    y: number,
    w: number,
    h: number,
    ramp: number,
    tone: number,
    nx = 0,
    ny = 0,
  ) {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) this.set(x + i, y + j, ramp, tone, nx, ny);
  }

  /** A raised (or sunken) panel with one-pixel chamfers that catch the light. */
  bevel(
    x: number,
    y: number,
    w: number,
    h: number,
    ramp: number,
    tone: number,
    depth = 1,
  ) {
    this.rect(x, y, w, h, ramp, tone);
    for (let i = 0; i < w; i++) {
      this.set(x + i, y, ramp, tone + depth, 0, 0.8 * Math.sign(depth));
      this.set(
        x + i,
        y + h - 1,
        ramp,
        tone - depth,
        0,
        -0.8 * Math.sign(depth),
      );
    }
    for (let j = 1; j < h - 1; j++) {
      this.set(x, y + j, ramp, tone + depth * 0.4, -0.8 * Math.sign(depth), 0);
      this.set(
        x + w - 1,
        y + j,
        ramp,
        tone - depth * 0.6,
        0.8 * Math.sign(depth),
        0,
      );
    }
  }

  line(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    ramp: number,
    tone: number,
  ) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++)
      this.set(
        x0 + ((x1 - x0) * i) / steps,
        y0 + ((y1 - y0) * i) / steps,
        ramp,
        tone,
      );
  }

  ellipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    ramp: number,
    tone: number,
  ) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
        if (((x - cx) / (rx + 0.3)) ** 2 + ((y - cy) / (ry + 0.3)) ** 2 <= 1)
          this.set(x, y, ramp, tone);
  }

  /** Reads a small drawing from text. Each character maps to a ramp and tone. */
  stamp(
    x: number,
    y: number,
    rows: string[],
    key: Record<string, [number, number]>,
  ) {
    for (const [j, row] of rows.entries())
      for (const [i, letter] of [...row].entries()) {
        const ink = key[letter];
        if (ink) this.set(x + i, y + j, ink[0], ink[1]);
      }
  }

  blit(from: Pixels, x: number, y: number) {
    for (let j = 0; j < from.height; j++)
      for (let i = 0; i < from.width; i++) {
        const at = (j * from.width + i) * 3;
        if (!from.data[at]) continue;
        const tx = x + i;
        const ty = y + j;
        if (tx < 0 || ty < 0 || tx >= this.width || ty >= this.height) continue;
        this.data.set(
          from.data.subarray(at, at + 3),
          (ty * this.width + tx) * 3,
        );
      }
  }

  save(path: string) {
    writeFileSync(path, encodePng(this.width, this.height, this.data, 2));
  }

  /** A colour preview, for checking the art outside the game. */
  preview(
    path: string,
    palette: Uint8Array,
    scale = 1,
    background = [40, 34, 60],
  ) {
    const w = this.width * scale;
    const out = new Uint8Array(w * this.height * scale * 3);
    for (let y = 0; y < this.height * scale; y++)
      for (let x = 0; x < w; x++) {
        const at =
          (Math.floor(y / scale) * this.width + Math.floor(x / scale)) * 3;
        const ramp = this.data[at] as number;
        const row =
          (ramp * 8 +
            Math.min(7, Math.round((this.data[at + 1] as number) / 32))) *
          4;
        for (let c = 0; c < 3; c++)
          out[(y * w + x) * 3 + c] = ramp
            ? (palette[row + c] as number)
            : (background[c] as number);
      }
    writeFileSync(path, encodePng(w, this.height * scale, out, 2));
  }
}

function packNormal(nx: number, ny: number) {
  const q = (n: number) => Math.min(15, Math.max(0, Math.round(n * 7 + 8)));
  return q(nx) * 16 + q(ny);
}

export function encodePng(
  width: number,
  height: number,
  data: Uint8Array,
  colorType: 2 | 6,
) {
  const stride = width * (colorType === 2 ? 3 : 4);
  const raw = new Uint8Array((stride + 1) * height);
  for (let y = 0; y < height; y++)
    raw.set(data.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  const chunk = (type: string, body: Uint8Array) => {
    const out = Buffer.alloc(body.length + 12);
    out.writeUInt32BE(body.length, 0);
    out.write(type, 4, "latin1");
    out.set(body, 8);
    out.writeUInt32BE(crc32(out.subarray(4, body.length + 8)), body.length + 8);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, colorType, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", new Uint8Array()),
  ]);
}

export function randomFrom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
