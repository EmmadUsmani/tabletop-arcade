import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Mesh,
  MeshBasicMaterial,
} from "three";

/** A flat line on the cloth, like a chalk mark or a streak of light. */
export class Ribbon {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly position: BufferAttribute;
  private readonly color: BufferAttribute;
  constructor(
    private readonly max = 48,
    additive = false,
    private readonly y = 0.0014,
  ) {
    const geometry = new BufferGeometry();
    this.position = new BufferAttribute(new Float32Array(max * 6), 3).setUsage(
      DynamicDrawUsage,
    ) as BufferAttribute;
    this.color = new BufferAttribute(new Float32Array(max * 8), 4).setUsage(
      DynamicDrawUsage,
    ) as BufferAttribute;
    geometry.setAttribute("position", this.position);
    geometry.setAttribute("color", this.color);
    const index: number[] = [];
    for (let i = 0; i < max - 1; i++)
      index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    geometry.setIndex(index);
    this.mesh = new Mesh(
      geometry,
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        ...(additive && { blending: 2 }),
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }
  /** Points run from first to last with a width and an opacity each. */
  draw(
    points: readonly { x: number; z: number }[],
    width: (t: number) => number,
    tint: [number, number, number],
    alpha: (t: number) => number,
  ) {
    const n = Math.min(points.length, this.max);
    if (n < 2) {
      this.mesh.geometry.setDrawRange(0, 0);
      return;
    }
    for (let i = 0; i < n; i++) {
      const p = points[i] as { x: number; z: number };
      const a = points[Math.max(0, i - 1)] as { x: number; z: number };
      const b = points[Math.min(n - 1, i + 1)] as { x: number; z: number };
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const t = i / (n - 1);
      const w = width(t) / 2;
      const nx = (-(b.z - a.z) / l) * w;
      const nz = ((b.x - a.x) / l) * w;
      this.position.setXYZ(i * 2, p.x + nx, this.y, p.z + nz);
      this.position.setXYZ(i * 2 + 1, p.x - nx, this.y, p.z - nz);
      const o = alpha(t);
      this.color.setXYZW(i * 2, ...tint, o);
      this.color.setXYZW(i * 2 + 1, ...tint, o);
    }
    this.position.needsUpdate = this.color.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, (n - 1) * 6);
  }
  clear() {
    this.mesh.geometry.setDrawRange(0, 0);
  }
}
