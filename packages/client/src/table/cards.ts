import {
  type BlackjackCard,
  cardRanks,
  cardSuits,
} from "@tabletop-arcade/shared";
import {
  BufferGeometry,
  CanvasTexture,
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  type Matrix4,
  type MeshPhysicalMaterial,
  SRGBColorSpace,
} from "three";
import { lacquer } from "../stage/materials";
import { fillPalette, R } from "../world/ramps";

export const cardWidth = 0.1;
export const cardHeight = 0.14;
export const cardThickness = 0.0009;
const columns = 13;
const rows = 5;
const cellW = 240;
const cellH = 336;
export const backCell = columns * 4;

export function cardCell(card: BlackjackCard) {
  return cardSuits.indexOf(card.suit) * columns + cardRanks.indexOf(card.rank);
}

const suitPaths = {
  hearts:
    "M0 34 C-34 6 -38 -8 -34 -20 C-29 -34 -8 -36 0 -16 C8 -36 29 -34 34 -20 C38 -8 34 6 0 34Z",
  diamonds:
    "M0 -38 C8 -20 18 -8 29 0 C18 8 8 20 0 38 C-8 20 -18 8 -29 0 C-18 -8 -8 -20 0 -38Z",
  spades:
    "M0 -37 C10 -18 35 -8 33 12 C31 27 12 28 5 15 C6 26 10 33 17 37 L-17 37 C-10 33 -6 26 -5 15 C-12 28 -31 27 -33 12 C-35 -8 -10 -18 0 -37Z",
  clubs:
    "M0 -37 C16 -37 22 -20 11 -9 C28 -15 38 0 31 13 C24 25 8 21 5 11 C6 24 10 32 17 37 L-17 37 C-10 32 -6 24 -5 11 C-8 21 -24 25 -31 13 C-38 0 -28 -15 -11 -9 C-22 -20 -16 -37 0 -37Z",
} as const;

export function drawSuit(
  c: CanvasRenderingContext2D,
  suit: keyof typeof suitPaths,
  x: number,
  y: number,
  size: number,
  turn = 0,
) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(size / 74, size / 74);
  c.fill(new Path2D(suitPaths[suit]));
  c.restore();
}

const pipColumns = { l: 0.3, c: 0.5, r: 0.7 };
const pips: Record<string, [keyof typeof pipColumns, number][]> = {
  A: [],
  2: [
    ["c", 0],
    ["c", 1],
  ],
  3: [
    ["c", 0],
    ["c", 0.5],
    ["c", 1],
  ],
  4: [
    ["l", 0],
    ["r", 0],
    ["l", 1],
    ["r", 1],
  ],
  5: [
    ["l", 0],
    ["r", 0],
    ["c", 0.5],
    ["l", 1],
    ["r", 1],
  ],
  6: [
    ["l", 0],
    ["r", 0],
    ["l", 0.5],
    ["r", 0.5],
    ["l", 1],
    ["r", 1],
  ],
  7: [
    ["l", 0],
    ["r", 0],
    ["c", 0.25],
    ["l", 0.5],
    ["r", 0.5],
    ["l", 1],
    ["r", 1],
  ],
  8: [
    ["l", 0],
    ["r", 0],
    ["c", 0.25],
    ["l", 0.5],
    ["r", 0.5],
    ["c", 0.75],
    ["l", 1],
    ["r", 1],
  ],
  9: [
    ["l", 0],
    ["r", 0],
    ["l", 0.33],
    ["r", 0.33],
    ["c", 0.5],
    ["l", 0.67],
    ["r", 0.67],
    ["l", 1],
    ["r", 1],
  ],
  10: [
    ["l", 0],
    ["r", 0],
    ["c", 0.17],
    ["l", 0.33],
    ["r", 0.33],
    ["l", 0.67],
    ["r", 0.67],
    ["c", 0.83],
    ["l", 1],
    ["r", 1],
  ],
};

/** The court is played by the passengers, printed as the pixel people they are. */
const court = { J: 1, Q: 3, K: 2 } as const;

function drawCourt(
  c: CanvasRenderingContext2D,
  sheet: { data: Uint8ClampedArray; width: number },
  rank: keyof typeof court,
  red: boolean,
  x: number,
  y: number,
) {
  const row = court[rank];
  const palette = new Uint8Array(64 * 8 * 4);
  fillPalette(palette, "card", "noon", "noon", 0);
  const swap: Record<number, number> = red
    ? { [R.teal]: R.red, [R.plum]: R.red, [R.navy]: R.red }
    : { [R.red]: R.navy, [R.plum]: R.navy, [R.teal]: R.navy };
  const plot = (
    cellX: number,
    cellY: number,
    w: number,
    h: number,
    dx: number,
    dy: number,
    up: boolean,
    cut: number,
  ) => {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        if (dy + j >= cut) continue;
        const at = ((cellY + j) * sheet.width + cellX + i) * 4;
        let ramp = sheet.data[at] as number;
        if (!ramp) continue;
        ramp = swap[ramp] ?? ramp;
        const tone = Math.min(
          7,
          Math.max(0, Math.round((sheet.data[at + 1] as number) / 32 + 1.3)),
        );
        const color = (ramp * 8 + tone) * 4;
        c.fillStyle = `rgb(${palette[color]} ${palette[color + 1]} ${palette[color + 2]})`;
        const px = x + (dx + i) * 2;
        const py = y + (dy + j) * 2;
        if (up) c.fillRect(px, py, 2.4, 2.4);
        else c.fillRect(cellW - px - 2, cellH - py - 2, 2.4, 2.4);
      }
  };
  for (const up of [false, true]) {
    plot(12 * 92, row * 112, 116, 112, -58 + 0, 46, up, 82);
    plot(0, row * 112, 92, 92, -46, -4, up, 82);
  }
}

/** Paper is a touch darker where it was cut, which keeps a fanned hand legible. */
function edge(c: CanvasRenderingContext2D) {
  for (const [inset, alpha] of [
    [1.5, 0.5],
    [4, 0.16],
    [7, 0.07],
  ] as const) {
    c.strokeStyle = `rgb(96 66 48 / ${alpha})`;
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(inset, inset, cellW - inset * 2, cellH - inset * 2, 15);
    c.stroke();
  }
}

function drawFaces(
  court: { data: Uint8ClampedArray; width: number } | undefined,
) {
  const canvas = document.createElement("canvas");
  canvas.width = columns * cellW;
  canvas.height = rows * cellH;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("No 2D canvas");
  c.fillStyle = "#f6f0e2";
  c.fillRect(0, 0, canvas.width, canvas.height);
  for (const [row, suit] of cardSuits.entries())
    for (const [column, rank] of cardRanks.entries()) {
      c.save();
      c.translate(column * cellW, row * cellH);
      c.beginPath();
      c.rect(0, 0, cellW, cellH);
      c.clip();
      const red = suit === "hearts" || suit === "diamonds";
      c.fillStyle = red ? "#ab1420" : "#0d0c12";
      const corner = () => {
        c.font = `600 ${rank === "10" ? 60 : 68}px Bodoni, Georgia, serif`;
        c.textAlign = "center";
        c.textBaseline = "alphabetic";
        c.save();
        c.translate(35, 64);
        if (rank === "10") c.scale(0.82, 1);
        c.fillText(rank, 0, 0);
        c.restore();
        drawSuit(c, suit, 35, 92, 40);
      };
      corner();
      c.save();
      c.translate(cellW, cellH);
      c.rotate(Math.PI);
      corner();
      c.restore();
      if (rank === "J" || rank === "Q" || rank === "K") {
        c.save();
        c.strokeStyle = red ? "#b3202b" : "#1b1a22";
        c.lineWidth = 1.6;
        c.strokeRect(63, 24, cellW - 126, cellH - 48);
        c.fillStyle = red ? "#f7ddca" : "#dfe3ea";
        c.fillRect(64, 25, cellW - 128, cellH - 50);
        c.beginPath();
        c.rect(64, 25, cellW - 128, cellH - 50);
        c.clip();
        if (court) drawCourt(c, court, rank, red, cellW / 2, 6);
        c.fillStyle = red ? "#b3202b" : "#1b1a22";
        c.fillRect(64, cellH / 2 - 1.5, cellW - 128, 3);
        c.restore();
        drawSuit(c, suit, 82, 46, 26);
        drawSuit(c, suit, cellW - 82, cellH - 46, 26, Math.PI);
      } else if (rank === "A") {
        drawSuit(c, suit, cellW / 2, cellH / 2, suit === "spades" ? 150 : 104);
        if (suit === "spades") {
          c.strokeStyle = "#f6f0e2";
          c.lineWidth = 3;
          c.beginPath();
          c.arc(cellW / 2, cellH / 2 + 4, 25, 0, 7);
          c.stroke();
          c.fillStyle = "#f6f0e2";
          c.font = "28px Limelight, serif";
          c.textAlign = "center";
          c.fillText("TA", cellW / 2, cellH / 2 + 14);
        }
      } else {
        for (const [col, t] of pips[rank] ?? [])
          drawSuit(
            c,
            suit,
            pipColumns[col] * cellW,
            62 + t * (cellH - 124),
            47,
            t > 0.5 ? Math.PI : 0,
          );
      }
      edge(c);
      c.restore();
    }
  // The back: a sunburst over rails, in one ink with a gilt line.
  c.save();
  c.translate(0, 4 * cellH);
  c.beginPath();
  c.rect(0, 0, cellW, cellH);
  c.clip();
  c.fillStyle = "#f6f0e2";
  c.fillRect(0, 0, cellW, cellH);
  c.beginPath();
  c.roundRect(14, 14, cellW - 28, cellH - 28, 8);
  c.fillStyle = "#8c1f2e";
  c.fill();
  c.clip();
  for (const flip of [0, 1]) {
    c.save();
    if (flip) {
      c.translate(cellW, cellH);
      c.rotate(Math.PI);
    }
    c.beginPath();
    c.rect(0, 0, cellW, cellH / 2);
    c.clip();
    for (let k = 0; k < 34; k++) {
      const a = Math.PI + (Math.PI * (k + 0.5)) / 34;
      c.beginPath();
      c.moveTo(cellW / 2, cellH / 2);
      c.lineTo(
        cellW / 2 + Math.cos(a - 0.021) * 260,
        cellH / 2 + Math.sin(a - 0.021) * 260,
      );
      c.lineTo(
        cellW / 2 + Math.cos(a + 0.021) * 260,
        cellH / 2 + Math.sin(a + 0.021) * 260,
      );
      c.fillStyle = k % 2 ? "#e9c98d" : "#c25a4a";
      c.fill();
    }
    for (const [r, fill] of [
      [62, "#8c1f2e"],
      [57, "#e9c98d"],
      [53, "#8c1f2e"],
      [40, "#e9c98d"],
      [37, "#5d1424"],
    ] as const) {
      c.beginPath();
      c.arc(cellW / 2, cellH / 2, r, 0, 7);
      c.fillStyle = fill;
      c.fill();
    }
    c.restore();
  }
  c.fillStyle = "#e9c98d";
  c.font = "38px Limelight, serif";
  c.textAlign = "center";
  c.fillText("TA", cellW / 2, cellH / 2 + 13);
  c.strokeStyle = "#e9c98d";
  c.lineWidth = 3;
  c.beginPath();
  c.roundRect(20, 20, cellW - 40, cellH - 40, 6);
  c.stroke();
  edge(c);
  c.restore();
  return canvas;
}

function cardGeometry() {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const side: number[] = [];
  const index: number[] = [];
  const r = 0.0066;
  const outline: [number, number][] = [];
  for (const [cx, cz, from] of [
    [cardWidth / 2 - r, cardHeight / 2 - r, 0],
    [-cardWidth / 2 + r, cardHeight / 2 - r, 1],
    [-cardWidth / 2 + r, -cardHeight / 2 + r, 2],
    [cardWidth / 2 - r, -cardHeight / 2 + r, 3],
  ] as const)
    for (let i = 0; i <= 4; i++) {
      const a = (from + i / 4) * (Math.PI / 2);
      outline.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  // Dealt cards keep a trace of the bend they left the shoe with.
  const bow = (x: number, z: number) =>
    0.0016 * (1 - (x / (cardWidth / 2)) ** 2) +
    0.0006 * (z / (cardHeight / 2)) ** 2;
  const slope = (x: number) => (-0.0032 * x) / (cardWidth / 2) ** 2;
  // Strips across the width so that the bend shows in the light.
  const strips = 8;
  const edgeAt = (x: number) => {
    const inner = cardWidth / 2 - r;
    const over = Math.max(0, Math.abs(x) - inner);
    return cardHeight / 2 - r + Math.sqrt(Math.max(0, r * r - over * over));
  };
  const xs = [
    -1,
    -0.97,
    -0.9,
    ...Array.from(
      { length: strips - 1 },
      (_, i) => -0.8 + (1.6 * (i + 0.5)) / (strips - 1),
    ),
    0.9,
    0.97,
    1,
  ].map((u) => (u * cardWidth) / 2);
  for (const face of [1, -1]) {
    const base = position.length / 3;
    for (const x of xs) {
      const z = edgeAt(x);
      for (const s of [-1, 0, 1]) {
        const pz = z * s;
        position.push(x, bow(x, pz) + (face * cardThickness) / 2, pz);
        const nx = -slope(x);
        normal.push(face * nx, face, 0);
        const u = x / cardWidth + 0.5;
        const v = 0.5 - pz / cardHeight;
        uv.push(face > 0 ? u : 1 - u, v);
        side.push(face > 0 ? 0 : 1);
      }
    }
    for (let i = 0; i < xs.length - 1; i++)
      for (let j = 0; j < 2; j++) {
        const a = base + i * 3 + j;
        const b = a + 3;
        if (face > 0) index.push(a, a + 1, b, b, a + 1, b + 1);
        else index.push(a, b, a + 1, b, b + 1, a + 1);
      }
  }
  const base = position.length / 3;
  for (let i = 0; i <= outline.length; i++) {
    const [x, z] = outline[i % outline.length] as [number, number];
    const l = Math.hypot(x, z);
    for (const face of [1, -1]) {
      position.push(x, bow(x, z) + (face * cardThickness) / 2, z);
      normal.push(x / l, 0, z / l);
      uv.push(0.02, 0.5);
      side.push(0);
    }
  }
  for (let i = 0; i < outline.length; i++) {
    const a = base + i * 2;
    index.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setAttribute("aSide", new Float32BufferAttribute(side, 1));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

/** Every card on the table, drawn in one call. Call begin, add, then end each frame. */
export class CardLayer {
  readonly mesh: InstancedMesh<BufferGeometry, MeshPhysicalMaterial>;
  private readonly cells: InstancedBufferAttribute;
  private count = 0;
  constructor(
    court: { data: Uint8ClampedArray; width: number } | undefined,
    max = 420,
  ) {
    const texture = new CanvasTexture(drawFaces(court));
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 16;
    const material = lacquer({
      map: texture,
      roughness: 0.62,
      specularIntensity: 0.4,
      envMapIntensity: 0.6,
    });
    const windows = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      windows.call(material, shader, renderer);
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute float aCell;\nattribute float aSide;",
        )
        .replace(
          "#include <uv_vertex>",
          `#include <uv_vertex>
          float cell = mix(aCell, ${backCell}.0, aSide);
          vec2 corner = vec2(mod(cell, ${columns}.0), ${rows - 1}.0 - floor(cell / ${columns}.0));
          vMapUv = (corner + clamp(uv, 0.004, 0.996)) / vec2(${columns}.0, ${rows}.0);`,
        );
    };
    material.customProgramCacheKey = () => "cards";
    const geometry = cardGeometry();
    this.cells = new InstancedBufferAttribute(new Float32Array(max), 1);
    this.cells.setUsage(DynamicDrawUsage);
    geometry.setAttribute("aCell", this.cells);
    this.mesh = new InstancedMesh(geometry, material, max);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }
  begin() {
    this.count = 0;
  }
  add(cell: number, matrix: Matrix4) {
    if (this.count >= this.cells.count) return;
    this.cells.setX(this.count, cell);
    this.mesh.setMatrixAt(this.count++, matrix);
  }
  end() {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.cells.needsUpdate = true;
  }
}
