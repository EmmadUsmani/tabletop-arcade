import type { Sheet } from "../world/art";
import type { SpriteDraw } from "../world/World";
import { type Bit, bitNames } from "./Cast";

type Spark = {
  bit: Bit;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  life: number;
  age: number;
  /** Plays the puffs from large to small as it ages. */
  puff?: boolean;
  swap?: [number, number];
  lift?: number;
};

/** Pixel effects that play in front of the table. */
export class Sparks {
  private readonly list: Spark[] = [];

  add(spark: Partial<Spark> & { bit: Bit; x: number; y: number }) {
    if (this.list.length > 380) this.list.shift();
    this.list.push({
      vx: 0,
      vy: 0,
      gravity: 0,
      drag: 0,
      life: 0.6,
      age: 0,
      ...spark,
    });
  }

  burst(
    x: number,
    y: number,
    count: number,
    speed: number,
    bits: Bit[],
    life = 0.6,
    gravity = 160,
  ) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.65);
      this.add({
        bit: bits[i % bits.length] as Bit,
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - speed * 0.35,
        gravity,
        drag: 1.4,
        life: life * (0.6 + Math.random() * 0.6),
      });
    }
  }

  steam(
    x: number,
    y: number,
    count: number,
    spread: number,
    rise = 34,
    life = 1.3,
  ) {
    for (let i = 0; i < count; i++)
      this.add({
        bit: "puff3",
        puff: true,
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * spread * 0.4,
        vx: (Math.random() - 0.5) * 22,
        vy: -rise * (0.5 + Math.random() * 0.8),
        drag: 0.6,
        life: life * (0.6 + Math.random() * 0.7),
      });
  }

  confetti(width: number, count: number) {
    const swaps: [number, number][] = [
      [36, 32],
      [36, 33],
      [36, 34],
      [36, 35],
      [36, 36],
    ];
    for (let i = 0; i < count; i++)
      this.add({
        bit: Math.random() < 0.6 ? "square" : "dot",
        x: Math.random() * width,
        y: -10 - Math.random() * 130,
        vx: (Math.random() - 0.5) * 30,
        vy: 40 + Math.random() * 40,
        gravity: 14,
        drag: 0.3,
        life: 5,
        swap: swaps[i % swaps.length],
      });
  }

  clear() {
    this.list.length = 0;
  }

  update(seconds: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i] as Spark;
      s.age += seconds;
      if (s.age >= s.life) {
        this.list.splice(i, 1);
        continue;
      }
      const drag = Math.exp(-s.drag * seconds);
      s.vx *= drag;
      s.vy = s.vy * drag + s.gravity * seconds;
      s.x += s.vx * seconds;
      s.y += s.vy * seconds;
    }
  }

  draw(out: SpriteDraw[], bits: Sheet) {
    for (const s of this.list) {
      const t = s.age / s.life;
      const bit = s.puff
        ? (`puff${Math.max(0, 3 - Math.floor(t * 3.6))}` as Bit)
        : s.bit;
      if (s.bit === "square" && Math.sin(s.age * 9 + s.vx) < -0.3) continue;
      out.push({
        sheet: bits,
        u: bitNames.indexOf(bit) * 16,
        v: 0,
        w: 16,
        h: 16,
        x: s.x - 8,
        y: s.y - 8,
        fade: s.puff ? 1.3 - t * 1.05 : t > 0.75 ? 1.1 - (t - 0.75) * 4 : 1.1,
        swap: s.swap,
        lift: s.lift ?? (s.swap ? -1 : 0),
        unlit: true,
      });
    }
  }
}
