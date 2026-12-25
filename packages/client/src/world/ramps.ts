/**
 * The one palette. Everything in the pixel world stores a ramp (a material)
 * and a tone (0 dark to 7 bright), never a colour. The world shader turns that
 * into a colour here, and the lights over the real table are mixed from the
 * same rows, so the two halves can't drift apart.
 */
export const toneCount = 8;

export const R = {
  none: 0,
  // Interior, lit by the lamp and the windows.
  mahogany: 1,
  honey: 2,
  brass: 3,
  wall: 4,
  trim: 5,
  drape: 6,
  cream: 7,
  iron: 8,
  paper: 9,
  carpet: 10,
  // Passengers.
  fox: 11,
  bear: 12,
  grey: 13,
  snow: 14,
  tan: 15,
  frog: 16,
  ink: 17,
  pink: 18,
  navy: 19,
  red: 20,
  mustard: 21,
  teal: 22,
  plum: 23,
  green: 24,
  eye: 25,
  rust: 26,
  // Unlit: always shown at their own tone.
  glow: 32,
  signalRed: 33,
  signalGreen: 34,
  led: 35,
  white: 36,
  steam: 37,
  // Outside, coloured by the time of day.
  skyHigh: 40,
  skyLow: 41,
  cloud: 42,
  far: 43,
  mid: 44,
  near: 45,
  leaf: 46,
  water: 47,
  stone: 48,
  track: 49,
  lit: 50,
  star: 51,
  roof: 52,
  sand: 53,
} as const;
export const rampCount = 64;
export const firstUnlitRamp = 32;
export const firstOutsideRamp = 40;

type Hex = string;
export type Rgb = [number, number, number];

export function hexToRgb(hex: Hex): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toLinear = (c: number) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const toGamma = (c: number) =>
  c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;

function oklab([r, g, b]: Rgb): Rgb {
  const lr = toLinear(r / 255);
  const lg = toLinear(g / 255);
  const lb = toLinear(b / 255);
  const l = Math.cbrt(
    0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb,
  );
  const m = Math.cbrt(
    0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb,
  );
  const s = Math.cbrt(
    0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb,
  );
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab([L, a, b]: Rgb): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const out: Rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return out.map((c) =>
    Math.round(255 * toGamma(Math.min(1, Math.max(0, c)))),
  ) as Rgb;
}

/** Spreads a few hand-picked colours over the eight tones. */
export function ramp(...stops: Hex[]): Rgb[] {
  const labs = stops.map((hex) => oklab(hexToRgb(hex)));
  return Array.from({ length: toneCount }, (_, tone) => {
    const at = (tone / (toneCount - 1)) * (labs.length - 1);
    const index = Math.min(labs.length - 2, Math.floor(at));
    const from = labs[index] as Rgb;
    const to = labs[index + 1] as Rgb;
    const f = at - index;
    return fromOklab([
      from[0] + (to[0] - from[0]) * f,
      from[1] + (to[1] - from[1]) * f,
      from[2] + (to[2] - from[2]) * f,
    ]);
  });
}

type Ramps = Partial<Record<keyof typeof R, Rgb[]>>;

/** Shadows lean plum, highlights lean lamp-yellow. */
export const interior: Ramps = {
  mahogany: ramp("#160a17", "#4a1f24", "#9a4a2e", "#efa863"),
  honey: ramp("#23101d", "#7a4327", "#c98a45", "#ffe3a0"),
  brass: ramp("#1f1220", "#7a4a1e", "#d99a35", "#fff3b8"),
  cream: ramp("#2a1c33", "#8d6f6c", "#dcc29c", "#fff6dc"),
  iron: ramp("#0e0b18", "#2b2b3d", "#5e6478", "#c3cbd2"),
  paper: ramp("#33263f", "#96829a", "#e6d8cc", "#fffdf0"),
  fox: ramp("#2b0f1e", "#8d3420", "#e07a2f", "#ffd089"),
  bear: ramp("#1b0e1a", "#54301f", "#9a6238", "#e9b878"),
  grey: ramp("#17131f", "#474654", "#8b8c92", "#e4e0d6"),
  snow: ramp("#3a2c45", "#9a889a", "#e9dccf", "#fffef4"),
  tan: ramp("#2a1420", "#7e5338", "#cda06a", "#fdeab9"),
  frog: ramp("#0e1c1f", "#2a5a35", "#6fae45", "#e1f08c"),
  ink: ramp("#0c0a16", "#252338", "#4c4a68", "#a9a9bd"),
  pink: ramp("#3d1430", "#a34c5c", "#ee9a92", "#ffe0cd"),
  navy: ramp("#0b0c1f", "#1f2c55", "#3f62a0", "#a9cfe6"),
  red: ramp("#24081a", "#7d1a2c", "#d2413a", "#ffb489"),
  mustard: ramp("#2a1420", "#87541a", "#dda032", "#fff0a0"),
  teal: ramp("#081820", "#12505a", "#2f9a90", "#b7efc8"),
  plum: ramp("#160a24", "#4b2150", "#93477f", "#eeb0b8"),
  green: ramp("#0b1719", "#1c4a36", "#46885a", "#c6e2a0"),
  eye: ramp("#0a0610", "#120b1a", "#1d1428", "#3a2c45"),
  rust: ramp("#1f0c17", "#6b2d22", "#b8603a", "#f3bd84"),
  glow: ramp("#7a2f16", "#e07a22", "#ffc65a", "#fffbe0"),
  signalRed: ramp("#3a0710", "#a3131f", "#ff4a35", "#ffd2b0"),
  signalGreen: ramp("#06251c", "#0f7a4c", "#3fe08a", "#d8ffd0"),
  led: ramp("#2a0d08", "#8a2a0c", "#ff8a1f", "#ffe9a8"),
  white: ramp("#8a7a90", "#d8ccd0", "#fff8e8", "#ffffff"),
  steam: ramp("#6a5f7c", "#a79cae", "#ddd3d3", "#fffaf0"),
};

export type CarriageName = "card" | "billiard" | "hockey";
/** Each carriage re-dyes the same four ramps. */
export const carriages: Record<CarriageName, Ramps> = {
  card: {
    wall: ramp("#0b1420", "#173c3c", "#2f6a58", "#a9cf9a"),
    trim: ramp("#160a17", "#4a1f24", "#9a4a2e", "#efa863"),
    drape: ramp("#1f0819", "#6e1a30", "#b93a3c", "#ff9f7a"),
    carpet: ramp("#1a0a1a", "#4f1b30", "#8f3a3c", "#e79a72"),
  },
  billiard: {
    wall: ramp("#0c0d20", "#22294e", "#46548a", "#b3bedc"),
    trim: ramp("#140c16", "#3c2422", "#7d5134", "#deb27a"),
    drape: ramp("#1c1020", "#6d4319", "#bd862f", "#ffe092"),
    carpet: ramp("#0c1020", "#1e3346", "#3d6672", "#a4cdbf"),
  },
  hockey: {
    wall: ramp("#3a2838", "#a5745f", "#eccb98", "#fff6d8"),
    trim: ramp("#2c1220", "#a03c2c", "#f08044", "#ffd79a"),
    drape: ramp("#0c2030", "#1c6070", "#45aaa6", "#c9f4d8"),
    carpet: ramp("#1e1628", "#4c4560", "#8b859a", "#dcd6d4"),
  },
};

/** Sky, land and the colour of light at one time of day. */
export type Hour = {
  ramps: Ramps;
  /** Light coming through the windows, and how strong it is. */
  sun: { color: Hex; strength: number };
  /** Skylight that fills the carriage. */
  fill: { color: Hex; strength: number };
  /** How much the lamp matters. It is always on. */
  lamp: number;
};

export const hours: Record<"noon" | "gold" | "dusk" | "night" | "dawn", Hour> =
  {
    noon: {
      sun: { color: "#fff0cf", strength: 1.15 },
      fill: { color: "#bfe0f0", strength: 0.85 },
      lamp: 0.45,
      ramps: {
        skyHigh: ramp("#2f7fc4", "#4fa3d8", "#7cc4e2"),
        skyLow: ramp("#7cc4e2", "#aee0e4", "#e2f4e0"),
        cloud: ramp("#8fb6d6", "#d5e6ea", "#fffdf2", "#ffffff"),
        far: ramp("#4f86b8", "#76a9c8", "#a8cfd6"),
        mid: ramp("#3a7f86", "#5da58a", "#9acb8c"),
        near: ramp("#2c6b4c", "#5aa04c", "#a8cf5c", "#e6ea8c"),
        leaf: ramp("#143c3c", "#24663f", "#56a044", "#c2dc66"),
        water: ramp("#17599a", "#2b87bd", "#5cbccd", "#eafbf0"),
        stone: ramp("#5a4f6c", "#a88f88", "#ecd6b0", "#fffbe8"),
        track: ramp("#3a3240", "#77685e", "#b09a78", "#e2cf9e"),
        lit: ramp("#5a6a80", "#7a90a0", "#a8c0c4", "#e0f0ea"),
        star: ramp("#7cc4e2", "#7cc4e2"),
        roof: ramp("#5a2630", "#b5483a", "#ee8a52", "#ffd290"),
        sand: ramp("#a5764e", "#dcb06e", "#f8e0a0", "#fff8d8"),
      },
    },
    gold: {
      sun: { color: "#ffb45e", strength: 1.6 },
      fill: { color: "#e8a890", strength: 0.62 },
      lamp: 0.7,
      ramps: {
        skyHigh: ramp("#4a5a9a", "#8a7ab0", "#d08f9c"),
        skyLow: ramp("#d08f9c", "#f8b080", "#ffe6a0"),
        cloud: ramp("#8a6a9c", "#e08a80", "#ffc98a", "#fff6d0"),
        far: ramp("#5a5490", "#8a70a0", "#c890a0"),
        mid: ramp("#4c4470", "#8a5a70", "#d08a68"),
        near: ramp("#3a3050", "#7a5038", "#c89040", "#ffdc80"),
        leaf: ramp("#1e1c38", "#43403a", "#8a7434", "#f0c45c"),
        water: ramp("#3c4a8c", "#8a70a0", "#f0a080", "#fff4c0"),
        stone: ramp("#3c2a4c", "#8a5a64", "#e8a878", "#fff0c0"),
        track: ramp("#2a2038", "#5a4248", "#a07858", "#f0c088"),
        lit: ramp("#a05a30", "#ffb040", "#ffe080", "#ffffe0"),
        star: ramp("#d08f9c", "#ffe6a0"),
        roof: ramp("#3a1830", "#8a3438", "#d86a40", "#ffc878"),
        sand: ramp("#6a4058", "#c07858", "#f8bc78", "#fff0b0"),
      },
    },
    dusk: {
      sun: { color: "#ff8a6a", strength: 0.75 },
      fill: { color: "#7a70b8", strength: 0.5 },
      lamp: 0.95,
      ramps: {
        skyHigh: ramp("#1c1f4e", "#3c3478", "#7a4a90"),
        skyLow: ramp("#7a4a90", "#d8647c", "#ffb878"),
        cloud: ramp("#3a2e68", "#8a4a80", "#e87a7c", "#ffd0a0"),
        far: ramp("#2c2a60", "#4c3c78", "#8a5488"),
        mid: ramp("#1f2048", "#38305c", "#6a4470"),
        near: ramp("#14173a", "#2a2c4c", "#4c4460", "#a07080"),
        leaf: ramp("#0c1028", "#1a2038", "#303850", "#70607a"),
        water: ramp("#1c1f4e", "#4c3c78", "#c86080", "#ffd8a0"),
        stone: ramp("#181838", "#38304c", "#6c5068", "#d08c88"),
        track: ramp("#100f26", "#24203a", "#443850", "#806070"),
        lit: ramp("#a04a20", "#ff9c30", "#ffd870", "#ffffd8"),
        star: ramp("#7a4a90", "#c890b0", "#ffe8d0"),
        roof: ramp("#141230", "#301e40", "#5c3050", "#a85868"),
        sand: ramp("#241e48", "#58406c", "#a86c80", "#f0b090"),
      },
    },
    night: {
      sun: { color: "#8fb4ff", strength: 0.3 },
      fill: { color: "#39508f", strength: 0.34 },
      lamp: 1.1,
      ramps: {
        skyHigh: ramp("#070b22", "#0d1738", "#152450"),
        skyLow: ramp("#152450", "#22386a", "#3a5684"),
        cloud: ramp("#101a40", "#223460", "#46608c", "#a8bcc8"),
        far: ramp("#101c44", "#1a2c58", "#2c4670"),
        mid: ramp("#0b1434", "#132144", "#22365a"),
        near: ramp("#070d24", "#0e1a34", "#1c2e48", "#46607c"),
        leaf: ramp("#050918", "#0a1428", "#15243a", "#38506a"),
        water: ramp("#091336", "#16285a", "#38588c", "#dcecd8"),
        stone: ramp("#090d24", "#161c38", "#2a3450", "#6a7c94"),
        track: ramp("#06081a", "#0f1428", "#1e263c", "#465068"),
        lit: ramp("#8a3c18", "#f08c28", "#ffce68", "#fffbd0"),
        star: ramp("#22386a", "#8aa4cc", "#fffbe8"),
        roof: ramp("#070a20", "#121730", "#222a48", "#4c5a78"),
        sand: ramp("#0e1838", "#23365c", "#48628a", "#a0b8c4"),
      },
    },
    dawn: {
      sun: { color: "#ffc0a0", strength: 1.0 },
      fill: { color: "#a0b8e0", strength: 0.62 },
      lamp: 0.75,
      ramps: {
        skyHigh: ramp("#3c5a9c", "#7088c0", "#b0a0cc"),
        skyLow: ramp("#b0a0cc", "#f4b8b0", "#fff0c4"),
        cloud: ramp("#7a80b8", "#d0a0b8", "#ffd4b8", "#fffbe8"),
        far: ramp("#5c70a8", "#8a94bc", "#c4b4cc"),
        mid: ramp("#3c5480", "#647a94", "#a4a8a8"),
        near: ramp("#28405c", "#4a7068", "#8ca878", "#f0e0a0"),
        leaf: ramp("#14283c", "#28504c", "#58805c", "#c8cc88"),
        water: ramp("#3c5a9c", "#8890c0", "#f0b8b0", "#fffbdc"),
        stone: ramp("#3c3c64", "#7c7090", "#dcb4a8", "#fff4d8"),
        track: ramp("#2a2a48", "#5c5468", "#a08c88", "#e8ccac"),
        lit: ramp("#a86c50", "#f0a860", "#ffe0a0", "#fffff0"),
        star: ramp("#b0a0cc", "#fff0c4"),
        roof: ramp("#38284c", "#805060", "#d08070", "#ffd0a0"),
        sand: ramp("#5c5478", "#a88890", "#ecc0a0", "#fff0cc"),
      },
    },
  };
export type HourName = keyof typeof hours;

const dyed = ["wall", "trim", "drape", "carpet"] as const;

/** Fills one 8×64 RGBA palette for a carriage at a moment between two hours. */
export function fillPalette(
  out: Uint8Array,
  carriage: CarriageName,
  from: HourName,
  to: HourName,
  mix: number,
) {
  const put = (name: string, tones: Rgb[] | undefined, other?: Rgb[]) => {
    const row = R[name as keyof typeof R];
    if (!tones || row === undefined) return;
    for (let tone = 0; tone < toneCount; tone++) {
      const a = tones[tone] as Rgb;
      const b = (other ?? tones)[tone] as Rgb;
      const at = (row * toneCount + tone) * 4;
      for (let c = 0; c < 3; c++)
        out[at + c] = Math.round(
          (a[c] as number) + ((b[c] as number) - (a[c] as number)) * mix,
        );
      out[at + 3] = 255;
    }
  };
  for (const [name, tones] of Object.entries(interior)) put(name, tones);
  // The other two carriages keep their dyes in spare rows, for the platform,
  // where all three stand in one picture.
  for (const [bank, other] of (["billiard", "hockey"] as const).entries())
    for (const [index, name] of dyed.entries())
      for (const [tone, color] of (carriages[other][name] ?? []).entries())
        out.set(
          [...color, 255],
          ((56 + bank * 4 + index) * toneCount + tone) * 4,
        );
  for (const [name, tones] of Object.entries(carriages[carriage]))
    put(name, tones);
  for (const [name, tones] of Object.entries(hours[from].ramps))
    put(name, tones, hours[to].ramps[name as keyof typeof R]);
}
