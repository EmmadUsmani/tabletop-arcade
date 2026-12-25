import {
  CanvasTexture,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector3,
} from "three";

/** Soft dark contact patches, where things sit too close for shadow maps. */
export class ContactLayer {
  readonly mesh: InstancedMesh;
  private count = 0;
  private readonly matrix = new Matrix4();
  private readonly scale = new Vector3();
  constructor(max: number, opacity = 0.62, y = 0.0008) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const c = canvas.getContext("2d");
    if (c) {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(0.28, "rgba(0,0,0,0.72)");
      g.addColorStop(0.6, "rgba(0,0,0,0.2)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    }
    const geometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.mesh = new InstancedMesh(
      geometry,
      new MeshBasicMaterial({
        map: new CanvasTexture(canvas),
        transparent: true,
        opacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
      max,
    );
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.y = y;
  }
  private readonly y: number;
  begin() {
    this.count = 0;
  }
  add(x: number, z: number, size: number, depth = size, turn = 0, y = this.y) {
    if (this.count >= this.mesh.instanceMatrix.count) return;
    this.matrix
      .makeRotationY(turn)
      .scale(this.scale.set(size, 1, depth))
      .setPosition(x, y, z);
    this.mesh.setMatrixAt(this.count++, this.matrix);
  }
  end() {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
