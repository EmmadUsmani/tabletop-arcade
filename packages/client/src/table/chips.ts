import type { ChipValue } from "@tabletop-arcade/shared";
import {
  BufferGeometry,
  CanvasTexture,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  type Matrix4,
  SRGBColorSpace,
} from "three";
import { lacquer } from "../stage/materials";

export const chipRadius = 0.031;
export const chipThickness = 0.0068;

const looks: Record<ChipValue, { base: string; spot: string; ink: string }> = {
  1: { base: "#e9e2d0", spot: "#2f5c8f", ink: "#2f5c8f" },
  5: { base: "#b3242d", spot: "#f2e8d4", ink: "#b3242d" },
  25: { base: "#1f6d4a", spot: "#f2e8d4", ink: "#1f6d4a" },
  100: { base: "#1d1c24", spot: "#e6b95c", ink: "#1d1c24" },
  500: { base: "#5e2a72", spot: "#f0c9d8", ink: "#5e2a72" },
  1000: { base: "#d98a26", spot: "#3a1c20", ink: "#a65c12" },
  5000: { base: "#8f8f98", spot: "#c33b3b", ink: "#50505a" },
};
const spots = 6;

function paint(value: ChipValue) {
  const { base, spot, ink } = looks[value];
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("No 2D canvas");
  c.translate(128, 128);
  // Top face in the left square. The strip along the bottom wraps the edge.
  c.fillStyle = base;
  c.fillRect(-128, -128, 512, 320);
  c.fillStyle = spot;
  for (let k = 0; k < spots; k++) {
    c.save();
    c.rotate((k / spots) * Math.PI * 2);
    c.beginPath();
    c.moveTo(86, -23);
    c.lineTo(130, -30);
    c.lineTo(130, 30);
    c.lineTo(86, 23);
    c.fill();
    c.fillStyle = base;
    c.fillRect(100, -5, 32, 10);
    c.fillStyle = spot;
    c.restore();
  }
  c.beginPath();
  c.arc(0, 0, 90, 0, 7);
  c.fillStyle = base;
  c.fill();
  c.beginPath();
  c.arc(0, 0, 84, 0, 7);
  c.fillStyle = "#f3ead6";
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = ink;
  c.beginPath();
  c.arc(0, 0, 77, 0, 7);
  c.stroke();
  c.fillStyle = ink;
  c.font = `${value >= 1000 ? 62 : value >= 100 ? 74 : 104}px Limelight, serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(value >= 1000 ? `${value / 1000}K` : String(value), 0, 5);
  c.setTransform(1, 0, 0, 1, 0, 0);
  for (let k = 0; k < spots; k++) {
    c.fillStyle = spot;
    const x = ((k / spots) * 512 + 512 - 36) % 512;
    for (const at of [x, x - 512]) {
      c.fillRect(at, 256, 72, 64);
      c.fillStyle = base;
      c.fillRect(at + 30, 256, 12, 64);
      c.fillStyle = spot;
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function chipGeometry() {
  // Outline from the middle of the top, over a soft shoulder, to the bottom.
  const h = chipThickness;
  const r = chipRadius;
  const b = 0.0011;
  const profile: {
    r: number;
    y: number;
    nr: number;
    ny: number;
    side: boolean;
  }[] = [
    { r: 0, y: h - 0.0003, nr: 0, ny: 1, side: false },
    { r: r * 0.6, y: h - 0.0003, nr: 0, ny: 1, side: false },
    { r: r * 0.64, y: h, nr: -0.3, ny: 1, side: false },
    { r: r - b, y: h, nr: 0.2, ny: 1, side: false },
    { r: r - b * 0.3, y: h - b * 0.35, nr: 0.75, ny: 0.75, side: false },
    { r: r - b * 0.3, y: h - b * 0.35, nr: 0.75, ny: 0.75, side: true },
    { r, y: h - b, nr: 1, ny: 0.1, side: true },
    { r, y: b, nr: 1, ny: -0.1, side: true },
    { r: r - b, y: 0, nr: 0.3, ny: -1, side: true },
  ];
  const segments = 36;
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (const p of profile) {
      position.push(c * p.r, p.y, s * p.r);
      const l = Math.hypot(p.nr, p.ny);
      normal.push((c * p.nr) / l, p.ny / l, (s * p.nr) / l);
      if (p.side) uv.push(i / segments, 0.02 + 0.16 * (p.y / h));
      else uv.push(0.25 + (c * p.r * 0.246) / r, 0.6 - (s * p.r * 0.394) / r);
    }
  }
  const n = profile.length;
  for (let i = 0; i < segments; i++)
    for (let j = 0; j < n - 1; j++) {
      if (j === 4) continue;
      const a = i * n + j;
      const d = a + n;
      index.push(a, d, a + 1, d, d + 1, a + 1);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

export class ChipLayer {
  readonly group = new Group();
  private readonly meshes = new Map<
    ChipValue,
    { mesh: InstancedMesh; count: number }
  >();
  constructor(max = 260) {
    const geometry = chipGeometry();
    for (const key of Object.keys(looks)) {
      const value = Number(key) as ChipValue;
      const mesh = new InstancedMesh(
        geometry,
        lacquer({
          map: paint(value),
          roughness: 0.42,
          clearcoat: 0.15,
          clearcoatRoughness: 0.4,
        }),
        max,
      );
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.meshes.set(value, { mesh, count: 0 });
    }
  }
  begin() {
    for (const entry of this.meshes.values()) entry.count = 0;
  }
  add(value: ChipValue, matrix: Matrix4) {
    const entry = this.meshes.get(value);
    if (!entry || entry.count >= entry.mesh.instanceMatrix.count) return;
    entry.mesh.setMatrixAt(entry.count++, matrix);
  }
  end() {
    for (const { mesh, count } of this.meshes.values()) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
