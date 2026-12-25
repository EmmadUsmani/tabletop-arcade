import { R } from "../../packages/client/src/world/ramps";
import { Pixels } from "./pixels";

/**
 * The passengers. Each one is a small sculpture made of soft shapes, drawn
 * straight on at sprite size. Sizes are in sprite pixels, y points up and the
 * origin is the middle of the head (or the base of the neck for bodies).
 */
type V = [number, number, number];
type Shape = {
  kind: "ball" | "limb" | "ring" | "box";
  at: V;
  size: V;
  to?: V;
  tilt?: number;
  ramp: number;
  tone: number;
  soft: number;
  paint?: (p: V) => [number, number] | undefined;
};

const ball = (
  at: V,
  size: V,
  ramp: number,
  tone = 4.2,
  soft = 3,
  paint?: Shape["paint"],
): Shape => ({
  kind: "ball",
  at,
  size,
  ramp,
  tone,
  soft,
  paint,
});
const tilted = (shape: Shape, tilt: number): Shape => ({ ...shape, tilt });
const limb = (
  at: V,
  to: V,
  from: number,
  end: number,
  ramp: number,
  tone = 4.2,
  soft = 2,
): Shape => ({
  kind: "limb",
  at,
  to,
  size: [from, end, 0],
  ramp,
  tone,
  soft,
});
const ring = (
  at: V,
  radius: number,
  thickness: number,
  ramp: number,
  tone = 5,
): Shape => ({
  kind: "ring",
  at,
  size: [radius, thickness, 0],
  ramp,
  tone,
  soft: 0.01,
});
const box = (at: V, size: V, ramp: number, tone = 4, soft = 1): Shape => ({
  kind: "box",
  at,
  size,
  ramp,
  tone,
  soft,
});
const pair = (make: (side: 1 | -1) => Shape[]): Shape[] => [
  ...make(1),
  ...make(-1),
];

function distance(s: Shape, p: V) {
  let x = p[0] - s.at[0];
  let y = p[1] - s.at[1];
  const z = p[2] - s.at[2];
  if (s.tilt) {
    const c = Math.cos(s.tilt);
    const n = Math.sin(s.tilt);
    [x, y] = [c * x + n * y, c * y - n * x];
  }
  const [a, b, c] = s.size;
  switch (s.kind) {
    case "ball": {
      const k0 = Math.hypot(x / a, y / b, z / c);
      const k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c));
      return k1 === 0 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
    }
    case "limb": {
      const to = s.to as V;
      const d: V = [to[0] - s.at[0], to[1] - s.at[1], to[2] - s.at[2]];
      const h = Math.min(
        1,
        Math.max(
          0,
          (x * d[0] + y * d[1] + z * d[2]) /
            (d[0] ** 2 + d[1] ** 2 + d[2] ** 2),
        ),
      );
      return (
        Math.hypot(x - d[0] * h, y - d[1] * h, z - d[2] * h) - (a + (b - a) * h)
      );
    }
    case "ring":
      return Math.hypot(Math.hypot(x, y) - a, z) - b;
    case "box": {
      const qx = Math.abs(x) - a;
      const qy = Math.abs(y) - b;
      const qz = Math.abs(z) - c;
      return (
        Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) +
        Math.min(Math.max(qx, qy, qz), 0) -
        1.2
      );
    }
  }
}

function field(shapes: Shape[], p: V) {
  let d = 1e9;
  let nearest = 1e9;
  let owner = shapes[0] as Shape;
  for (const s of shapes) {
    const e = distance(s, p);
    if (e < nearest) {
      nearest = e;
      owner = s;
    }
    const k = s.soft;
    const h = Math.max(k - Math.abs(d - e), 0) / k;
    d = Math.min(d, e) - h * h * k * 0.25;
  }
  return { d, owner };
}

export type Expression = "calm" | "blink" | "happy" | "sad";
export const expressions: Expression[] = ["calm", "blink", "happy", "sad"];
export const headYaws = [0, 0.5, 1.0];
export const headCell = 92;
export const headCenter: [number, number] = [46, 57];
const headScale = 1.26;
const bodyScale = 0.92;
export const bodyCell: [number, number] = [116, 112];
export const neckAt: [number, number] = [58, 16];
export type Pose = "rest" | "cheer" | "think" | "stand";
export const poses: Pose[] = ["rest", "cheer", "think", "stand"];

function render(
  shapes: Shape[],
  target: Pixels,
  origin: [number, number],
  cell: [number, number, number, number],
  turn: (p: V) => V,
) {
  const [cx, cy, cw, ch] = cell;
  const depth = new Float32Array(cw * ch).fill(-1e9);
  const ss = 3;
  for (let py = 0; py < ch; py++)
    for (let px = 0; px < cw; px++) {
      const votes = new Map<
        string,
        {
          n: number;
          ramp: number;
          tone: number;
          nx: number;
          ny: number;
          z: number;
        }
      >();
      let hits = 0;
      for (let sub = 0; sub < ss * ss; sub++) {
        const x = px - origin[0] + ((sub % ss) + 0.5) / ss;
        const y = origin[1] - py - (Math.floor(sub / ss) + 0.5) / ss;
        let z = 75;
        let hit: Shape | undefined;
        for (let step = 0; step < 90 && z > -75; step++) {
          const { d, owner } = field(shapes, turn([x, y, z]));
          if (d < 0.08) {
            hit = owner;
            break;
          }
          z -= Math.max(0.1, d * 0.8);
        }
        if (!hit) continue;
        hits++;
        const e = 0.35;
        const at = (dx: number, dy: number, dz: number) =>
          field(shapes, turn([x + dx, y + dy, z + dz])).d;
        const g: V = [
          at(e, 0, 0) - at(-e, 0, 0),
          at(0, e, 0) - at(0, -e, 0),
          at(0, 0, e) - at(0, 0, -e),
        ];
        const len = Math.hypot(...g) || 1;
        const local = turn([x, y, z]);
        const [ramp, tone] = hit.paint?.(local) ?? [hit.ramp, hit.tone];
        const nx = g[0] / len;
        const ny = g[1] / len;
        const nz = g[2] / len;
        // Soft shading that belongs to the form; the lamp adds the rest.
        const form = tone - 0.9 + 1.0 * ny * 0.7 + 0.75 * nz;
        const vote = votes.get(`${ramp}`) ?? {
          n: 0,
          ramp,
          tone: 0,
          nx: 0,
          ny: 0,
          z: -1e9,
        };
        vote.n++;
        vote.tone += form;
        vote.nx += nx;
        vote.ny += ny;
        vote.z = Math.max(vote.z, z);
        votes.set(`${ramp}`, vote);
      }
      if (hits < 5) continue;
      let best:
        | {
            n: number;
            ramp: number;
            tone: number;
            nx: number;
            ny: number;
            z: number;
          }
        | undefined;
      for (const vote of votes.values())
        if (!best || vote.n > best.n) best = vote;
      if (!best) continue;
      depth[py * cw + px] = best.z;
      target.set(
        cx + px,
        cy + py,
        best.ramp,
        best.tone / best.n,
        best.nx / best.n,
        best.ny / best.n,
      );
    }
  // A darker edge where the shape ends or steps back, as a pixel artist would ink it.
  for (let py = 0; py < ch; py++)
    for (let px = 0; px < cw; px++) {
      const here = depth[py * cw + px] as number;
      if (here < -1e8) continue;
      let ink = 0;
      for (const [dx, dy, w] of [
        [1, 0, 1],
        [-1, 0, 1],
        [0, 1, 1.2],
        [0, -1, 0.35],
      ] as const) {
        const nx = px + dx;
        const ny = py + dy;
        const there =
          nx < 0 || ny < 0 || nx >= cw || ny >= ch
            ? 1e9
            : (depth[ny * cw + nx] as number);
        if (there < -1e8) ink = Math.max(ink, 1.7 * w);
        else if (there < 1e8 && here < there - 4) ink = Math.max(ink, 1.3);
      }
      if (ink) target.shade(cx + px, cy + py, -ink);
    }
}

type Face = {
  /** Eye centre on the face, and how big the eye is drawn. */
  eye: V;
  eyeSize?: "small" | "round" | "owl";
  mouth?: V;
  mouthWidth?: number;
};

export type Critter = {
  name: string;
  head: Shape[];
  face: Face;
  body: {
    coat: number;
    coatTone?: number;
    hand: number;
    extras: (pose: Pose) => Shape[];
    belly?: [number, number];
  };
};

const nose = (at: V, w: number, h: number, ramp: number = R.eye, tone = 2) =>
  ball(at, [w, h, w * 0.8], ramp, tone, 0.6);

const collar = (ramp: number, tone = 5): Shape[] =>
  pair((s) => [
    tilted(box([s * 6, -3, 13], [5, 2.4, 1.5], ramp, tone, 0.5), s * 0.5),
  ]);
const bow = (ramp: number): Shape[] => [
  ...pair((s) => [
    tilted(ball([s * 5.4, -4, 17], [5, 3.4, 2], ramp, 5, 0.6), s * 0.25),
  ]),
  ball([0, -4, 18.5], [2, 2.2, 2], ramp, 6, 0.5),
];
const buttons = (ramp: number, count = 3): Shape[] =>
  Array.from({ length: count }, (_, i) =>
    ball([0, -20 - i * 13, 19.5], [1.7, 1.7, 1.5], ramp, 6.5, 0.4),
  );
const scarf = (ramp: number): Shape[] => [
  {
    ...ball([0, -1, 3], [18, 6.5, 14], ramp, 4.8, 0.8),
    paint: (p) =>
      Math.abs(((p[0] + 40) % 9) - 4.5) < 1.6 ? [R.cream, 5.4] : undefined,
  },
  limb([9, -4, 13], [13, -30, 18], 4.6, 5.4, ramp, 4.6, 0.8),
];

export const critters: Critter[] = [
  {
    name: "badger",
    head: [
      ball([0, 0, 0], [21, 19, 18], R.snow, 4.9, 4, (p) => {
        const stripe = Math.abs(Math.abs(p[0]) - 9.5 + p[1] * 0.06);
        if (p[1] > -9 && stripe < 4.6 && p[2] > -3) return [R.ink, 2.6];
        if (Math.abs(p[0]) > 17) return [R.grey, 4.2];
      }),
      ball([0, -7, 15], [8.5, 7.5, 9], R.snow, 5.1, 5),
      nose([0, -5, 24], 4.2, 3.2),
      ...pair((s) => [
        ball([s * 19, 9, -2], [5.4, 6, 4], R.ink, 3, 1.5, (p) =>
          p[2] > 0 && Math.abs(Math.abs(p[0]) - 19) < 2.6 && p[1] < 11
            ? [R.snow, 4.8]
            : undefined,
        ),
      ]),
      // The conductor's cap.
      ball([0, 17, -1], [21, 9, 18], R.navy, 3.8, 0.8),
      box([0, 11.5, 0], [18, 1.6, 15.5], R.navy, 2.6, 0.6),
      tilted(ball([0, 9.5, 14], [16, 2.4, 9], R.ink, 2.4, 0.5), 0),
      ball([0, 17, 17], [4, 3.8, 2.2], R.brass, 6, 0.5),
    ],
    face: { eye: [9.2, -0.5, 16], mouth: [0, -12.5, 20], mouthWidth: 7 },
    body: {
      coat: R.navy,
      hand: R.grey,
      extras: () => [
        box([0, -16, 15], [7.5, 13, 2], R.paper, 5, 0.6),
        ...pair((s) => [
          tilted(
            box([s * 9.5, -17, 16], [2.6, 15, 1.8], R.navy, 4.8, 0.6),
            s * -0.16,
          ),
        ]),
        ...bow(R.red),
        ...buttons(R.brass),
        ...pair((s) => [box([s * 25, -4, 2], [6, 1, 5], R.brass, 5.5, 0.5)]),
      ],
    },
  },
  {
    name: "fox",
    head: [
      ball([0, 0, 0], [21, 17.5, 17], R.fox, 4.4, 4, (p) =>
        p[1] < -4 - Math.abs(p[0]) * 0.1 + (Math.abs(p[0]) > 9 ? 4 : 0)
          ? [R.snow, 5.2]
          : undefined,
      ),
      ...pair((s) => [ball([s * 14, -6, 5], [9, 7.5, 9], R.snow, 5.2, 4)]),
      ball([0, -6, 16], [6.5, 5.5, 11], R.fox, 4.6, 4, (p) =>
        p[1] < -6 ? [R.snow, 5.2] : undefined,
      ),
      nose([0, -3.6, 26.5], 3.4, 2.8),
      ...pair((s) => [
        limb([s * 13, 11, -1], [s * 18.5, 28, -3], 8, 1.4, R.fox, 4, 2),
        limb([s * 13.6, 13, 4], [s * 17.6, 24, 1], 4.4, 1, R.pink, 3.4, 0.5),
        ball([s * 18.4, 27.5, -3], [3, 4, 3], R.ink, 2.6, 1.5),
      ]),
    ],
    face: { eye: [8.6, 1.5, 16.5], mouth: [0, -10, 22], mouthWidth: 6 },
    body: {
      coat: R.teal,
      hand: R.ink,
      extras: () => [...scarf(R.mustard), ...buttons(R.brass)],
    },
  },
  {
    name: "bear",
    head: [
      ball([0, 0, 0], [23, 20, 19], R.bear, 4.2, 4),
      ball([0, -7, 15], [10.5, 8.5, 8], R.tan, 5, 3),
      nose([0, -3.6, 23], 4.6, 3.4),
      ...pair((s) => [
        ball([s * 17, 16, -1], [7.8, 7.8, 5], R.bear, 4, 1.5),
        ball([s * 17, 15.6, 4], [4.4, 4.4, 2], R.tan, 3.8, 0.5),
      ]),
    ],
    face: { eye: [9.6, 2.5, 18], mouth: [0, -10.8, 22], mouthWidth: 7 },
    body: {
      coat: R.red,
      hand: R.bear,
      belly: [R.cream, 5],
      extras: () => [{ ...ball([0, 0, 1], [17, 5.5, 13], R.red, 5, 0.6) }],
    },
  },
  {
    name: "hare",
    head: [
      ball([0, 0, 0], [18.5, 18, 17], R.grey, 4.9, 4),
      ...pair((s) => [
        ball([s * 5, -7.5, 14], [6.6, 5.6, 6], R.snow, 5.2, 2.5),
      ]),
      nose([0, -3.8, 20.5], 2.8, 2, R.pink, 4.5),
      ...pair((s) => [
        tilted(
          ball([s * 9.5, 27, -3], [5.6, 17, 4], R.grey, 4.6, 2.5),
          s * -0.16,
        ),
        tilted(
          ball([s * 9.6, 27, 0.2], [2.9, 12.5, 2], R.pink, 4.4, 0.4),
          s * -0.16,
        ),
        ring([s * 8.4, 1.4, 17.5], 6.2, 0.9, R.brass, 5.5),
      ]),
      limb([-2.4, 2, 19], [2.4, 2, 19], 0.8, 0.8, R.brass, 5.5, 0.1),
    ],
    face: { eye: [8.4, 1.2, 16.5], mouth: [0, -9, 19], mouthWidth: 4 },
    body: {
      coat: R.plum,
      hand: R.grey,
      extras: () => [...collar(R.cream), ...buttons(R.cream, 3)],
    },
  },
  {
    name: "owl",
    head: [
      ball([0, 0, 0], [23.5, 20, 18], R.tan, 3.7, 4, (p) =>
        p[1] > 6 && (Math.floor(p[0] / 3.4) + Math.floor(p[1] / 3)) % 2 === 0
          ? [R.rust, 3.6]
          : undefined,
      ),
      ...pair((s) => [
        ball([s * 9.4, 0.5, 12.5], [10.4, 11, 6.5], R.snow, 5, 1),
        ball([s * 9, 0.8, 17.6], [6.4, 6.6, 2.8], R.mustard, 5.4, 0.4),
        limb([s * 13, 13, 2], [s * 21, 24, -2], 5.2, 1.2, R.rust, 3.6, 2),
      ]),
      limb([0, -3, 19], [0, -9, 20], 2.8, 1, R.brass, 5, 0.5),
    ],
    face: { eye: [8.8, 0.8, 19], eyeSize: "owl" },
    body: {
      coat: R.rust,
      hand: R.tan,
      extras: () => [
        box([0, -14, 14], [7, 11, 2], R.paper, 5, 0.5),
        ...bow(R.green),
        ...buttons(R.brass),
      ],
    },
  },
  {
    name: "cat",
    head: [
      ball([0, 0, 0], [21.5, 17.5, 17], R.ink, 3.7, 4),
      ...pair((s) => [
        ball([s * 4.6, -7, 14.5], [6.4, 5, 5.5], R.snow, 5.1, 2),
      ]),
      nose([0, -4, 20], 2.4, 1.8, R.pink, 5),
      ...pair((s) => [
        limb([s * 13.5, 10, 0], [s * 17.5, 22, -1], 6.8, 1.6, R.ink, 3.6, 2),
        limb(
          [s * 13.8, 12, 4.5],
          [s * 16.6, 18.5, 3],
          3.2,
          0.8,
          R.pink,
          3.4,
          0.4,
        ),
      ]),
      tilted(ball([-5, 17, -1], [17, 5.5, 15], R.red, 4.6, 0.6), 0.22),
      limb([-6, 22, -1], [-7, 26, -1], 1.4, 1, R.red, 4, 0.6),
    ],
    face: {
      eye: [8.8, 0.5, 16],
      eyeSize: "round",
      mouth: [0, -8.4, 19.5],
      mouthWidth: 5,
    },
    body: {
      coat: R.cream,
      hand: R.ink,
      extras: () => [],
      belly: undefined,
    },
  },
  {
    name: "frog",
    head: [
      ball([0, -3, 0], [24, 15, 18], R.frog, 4.4, 4, (p) =>
        p[1] < -8 ? [R.cream, 5] : undefined,
      ),
      ...pair((s) => [
        ball([s * 12, 11, 6], [7.6, 7.6, 7.2], R.frog, 4.7, 3),
        ball([s * 12, 11.4, 9.8], [5.4, 5.4, 4.4], R.snow, 5.6, 0.3),
        ball([s * 5, 0.5, 18], [0.9, 0.9, 0.8], R.green, 2.4, 0.3),
      ]),
      // A yellow sou'wester, pushed back.
      ball([0, 14, -7], [20, 11, 13], R.mustard, 4.9, 1),
      ball([0, 6, -10], [27, 3, 15], R.mustard, 4.2, 1),
    ],
    face: {
      eye: [12, 11.4, 14],
      eyeSize: "round",
      mouth: [0, -5.5, 18],
      mouthWidth: 17,
    },
    body: {
      coat: R.mustard,
      hand: R.frog,
      extras: () => [...collar(R.mustard, 6), ...buttons(R.ink)],
    },
  },
  {
    name: "walrus",
    head: [
      ball([0, 1, 0], [22, 20, 18], R.rust, 4.3, 4),
      ...pair((s) => [
        ball([s * 6.5, -6.5, 14], [9, 7.2, 7], R.tan, 5.1, 2.5),
        tilted(
          ball([s * 8, -11, 18], [9.5, 3.6, 3.5], R.snow, 5.4, 1),
          s * -0.3,
        ),
        limb([s * 5, -13, 16], [s * 6, -23, 15], 2.4, 1.3, R.paper, 6, 0.3),
      ]),
      nose([0, -2.4, 20.5], 4.2, 2.8),
      // Bowler hat.
      ball([0, 21, -1], [15.5, 13, 14], R.ink, 3.2, 0.8),
      ball([0, 14, 0], [22, 2.6, 18], R.ink, 3.8, 0.6),
      ball([0, 17, 0], [16.2, 2.2, 14.8], R.red, 4, 0.3),
    ],
    face: { eye: [9.4, 4, 17] },
    body: {
      coat: R.green,
      hand: R.rust,
      extras: () => [
        box([0, -14, 14], [7, 11, 2], R.paper, 5, 0.5),
        ...bow(R.mustard),
        ...buttons(R.brass),
      ],
    },
  },
  {
    name: "mouse",
    head: [
      ball([0, 0, 0], [18.5, 16, 16], R.grey, 5.2, 4),
      ball([0, -5, 14], [6, 5, 8], R.snow, 5.4, 3),
      nose([0, -3.2, 22], 2.6, 2.1, R.pink, 5),
      ...pair((s) => [
        ball([s * 18, 14, -3], [11.5, 11.5, 3.4], R.grey, 4.8, 1.5),
        ball([s * 18, 13.8, 0], [7.8, 7.8, 1.6], R.pink, 4.8, 0.4),
      ]),
      ball([0, 14, -1], [13.5, 6.5, 12.5], R.navy, 4, 0.8),
      { ...ball([0, 11, 0], [14.6, 2.8, 13.6], R.paper, 5.4, 0.4) },
      ball([0, 21, -1], [3.2, 3, 3], R.red, 5, 0.4),
    ],
    face: { eye: [8, 0, 15.2], mouth: [0, -8.4, 18.5], mouthWidth: 4 },
    body: {
      coat: R.navy,
      hand: R.grey,
      extras: () => [
        ...collar(R.paper, 5.6),
        ball([0, -9, 17], [3, 4.4, 2], R.red, 5, 0.4),
      ],
    },
  },
];

function drawFace(
  target: Pixels,
  origin: [number, number],
  critter: Critter,
  yaw: number,
  expression: Expression,
) {
  const project = ([x, y, z]: V): [number, number, number] => [
    origin[0] + (x * Math.cos(yaw) + z * Math.sin(yaw)) * headScale,
    origin[1] - y * headScale,
    z * Math.cos(yaw) - x * Math.sin(yaw),
  ];
  const key: Record<string, [number, number]> = {
    k: [R.eye, 1.4],
    w: [R.white, 7],
    l: [R.eye, 3.4],
    r: [R.red, 3.4],
    p: [R.pink, 4.6],
    d: [R.eye, 2.6],
  };
  const { face } = critter;
  for (const side of [-1, 1] as const) {
    const [ex, ey, ez] = project([
      face.eye[0] * side,
      face.eye[1],
      face.eye[2],
    ]);
    if (ez < 5) continue;
    const thin = ez < 11;
    const owl = face.eyeSize === "owl";
    const x = Math.round(ex - (owl ? 3.5 : thin ? 1.5 : 2.5));
    const y = Math.round(ey - 3);
    if (expression === "blink") {
      target.stamp(
        x,
        y + 3,
        [
          owl ? "kkkkkkk" : thin ? "kkk" : "kkkkk",
          owl ? ".kkkkk." : thin ? ".kk" : ".kkk.",
        ],
        key,
      );
    } else if (expression === "happy") {
      target.stamp(
        x,
        y,
        owl
          ? ["..kkk..", ".kk.kk.", "kk...kk", "k.....k"]
          : thin
            ? [".kk", "kkk", "k.k", "k.k"]
            : [".kkk.", "kkkkk", "kk.kk", "k...k"],
        key,
      );
    } else {
      const eye = owl
        ? [
            "..kkk..",
            ".kwwkk.",
            "kkwwkkk",
            "kkkkkkk",
            "kkkkkwk",
            ".kkkkk.",
            "..kkk..",
          ]
        : face.eyeSize === "round"
          ? [".kkk.", "kwwkk", "kwwkk", "kkkkk", "kkkkk", "kkkwk", ".kkk."]
          : thin
            ? [".kk", "kwk", "kwk", "kkk", "kkk", ".kk"]
            : [".kkk.", "kwwkk", "kwwkk", "kkkkk", "kkkkk", ".kkk."];
      target.stamp(x, y, eye, key);
      if (expression === "sad") {
        // The brow lifts towards the nose.
        const w = (eye[0] as string).length;
        const skin = target.ramp(x - side * 3 + 2, y - 3);
        for (let i = 0; i < w; i++) {
          const outer = side < 0 ? w - 1 - i : i;
          const lid = Math.round((outer / w) * 3);
          for (let j = 0; j < lid; j++)
            if (skin) target.set(x + i, y + j, skin, 3.4);
          target.set(x + i, y + lid - 1, R.eye, 2.4);
        }
      }
    }
  }
  if (face.mouth) {
    const [mx, my, mz] = project(face.mouth);
    if (mz < 4) return;
    const w = (face.mouthWidth ?? 5) * headScale * Math.max(0.6, Math.cos(yaw));
    const half = Math.max(2, Math.round(w / 2));
    if (expression === "happy") {
      for (let i = -half; i <= half; i++) {
        const depth = Math.round(
          (1 - (i / (half + 0.5)) ** 2) * Math.min(6, 2 + half * 0.6),
        );
        for (let j = 0; j <= depth; j++)
          target.set(
            mx + i,
            my + j,
            j > depth * 0.55 ? R.pink : R.red,
            j === 0 ? 1.4 : j > depth * 0.55 ? 4.4 : 2,
          );
      }
    } else {
      const lift = expression === "sad" ? 1 : -1;
      for (let i = -half; i <= half; i++)
        target.set(
          mx + i,
          my + Math.round(lift * (i / half) ** 2 * (half > 5 ? 2 : 1)),
          R.eye,
          2,
        );
    }
  }
}

export function drawHead(
  target: Pixels,
  x: number,
  y: number,
  critter: Critter,
  yaw: number,
  expression: Expression,
) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const nod =
    expression === "sad" ? 0.16 : expression === "happy" ? -0.1 : 0.03;
  const cn = Math.cos(nod);
  const sn = Math.sin(nod);
  // Turn the ray into the head instead of turning the head.
  const turn = ([px, py, pz]: V): V => {
    const y1 = cn * py + sn * pz;
    const z1 = cn * pz - sn * py;
    return [
      (c * px - s * z1) / headScale,
      y1 / headScale,
      (c * z1 + s * px) / headScale,
    ];
  };
  render(critter.head, target, headCenter, [x, y, headCell, headCell], turn);
  drawFace(
    target,
    [x + headCenter[0], y + headCenter[1]],
    critter,
    yaw,
    expression,
  );
}

export function drawBody(
  target: Pixels,
  x: number,
  y: number,
  critter: Critter,
  pose: Pose,
) {
  const { coat, hand, extras, belly } = critter.body;
  const stripes = critter.name === "cat";
  const paint = stripes
    ? (p: V): [number, number] | undefined =>
        (p[1] + 400) % 11 < 4 ? [R.navy, 4] : undefined
    : belly
      ? (p: V): [number, number] | undefined =>
          Math.abs(p[1] + 32) < 5 &&
          Math.abs(((p[0] + 400) % 12) - 6) > Math.abs(p[1] + 32)
            ? belly
            : undefined
      : undefined;
  const t = critter.body.coatTone ?? 4;
  const arm = (s: 1 | -1, elbow: V, wrist: V): Shape[] => [
    { ...limb([s * 26, -11, 0], elbow, 8.6, 7.4, coat, t, 2.5), paint },
    { ...limb(elbow, wrist, 7.4, 6.2, coat, t + 0.2, 1.5), paint },
    ball([wrist[0], wrist[1], wrist[2] + 2], [6.6, 6.4, 6], hand, 4.6, 1),
  ];
  const arms: Record<Pose, Shape[]> = {
    rest: [
      ...arm(1, [35, -40, 6], [20, -62, 24]),
      ...arm(-1, [-35, -40, 6], [-20, -62, 24]),
    ],
    cheer: [
      ...arm(1, [42, -2, 4], [45, 26 - 14, 10]),
      ...arm(-1, [-42, -2, 4], [-45, 26 - 14, 10]),
    ],
    think: [
      ...arm(1, [33, -38, 12], [11, -12, 27]),
      ...arm(-1, [-34, -42, 8], [2, -48, 26]),
    ],
    stand: [
      ...arm(1, [38, -38, 4], [40, -58, 16]),
      ...arm(-1, [-37, -38, 0], [-39, -66, 4]),
    ],
  };
  render(
    [
      { ...ball([0, -10, 0], [29, 12, 13], coat, t, 9), paint },
      { ...limb([0, -26, 0], [0, -100, 0], 24, 27, coat, t, 10), paint },
      ball([0, 2, 0], [11, 9, 9], critter.head[0]?.ramp ?? R.grey, 3.4, 1),
      ...extras(pose),
      ...arms[pose],
    ],
    target,
    neckAt,
    [x, y, ...bodyCell],
    ([px, py, pz]) => [px / bodyScale, py / bodyScale, pz / bodyScale],
  );
}

export function bakeCritters() {
  const headsPerRow = headYaws.length * expressions.length;
  const width = headsPerRow * headCell + poses.length * bodyCell[0];
  const sheet = new Pixels(width, critters.length * bodyCell[1]);
  for (const [row, critter] of critters.entries()) {
    const y = row * bodyCell[1];
    let column = 0;
    for (const yaw of headYaws)
      for (const expression of expressions)
        drawHead(sheet, column++ * headCell, y, critter, yaw, expression);
    for (const [index, pose] of poses.entries())
      drawBody(
        sheet,
        headsPerRow * headCell + index * bodyCell[0],
        y,
        critter,
        pose,
      );
  }
  return sheet;
}
