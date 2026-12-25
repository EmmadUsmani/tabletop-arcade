import { poolTable } from "@tabletop-arcade/shared";
import {
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Path as HolePath,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { lacquer, matte, tiled } from "../stage/materials";
import { brass, clothMaterial } from "./blackjackTable";

const { length: L, width: W, ballRadius } = poolTable;
export const halfL = L / 2;
export const halfW = W / 2;
/** Server metres to scene metres: the long side runs across the picture. */
export const poolX = (x: number) => x - halfL;
export const poolZ = (y: number) => halfW - y;
export const tableX = (x: number) => x + halfL;
export const tableY = (z: number) => halfW - z;

const back = 0.05;
const outer = 0.185;
const top = 0.043;
const cornerHole = { d: 0.02, r: 0.075 };
const sideHole = { d: 0.028, r: 0.068 };

type Point = [number, number];

/** Cushion between two pockets: the nose is where the physics says the rail is. */
function cushionGeometry(
  start: Point,
  end: Point,
  out: Point,
  flareStart: number,
  flareEnd: number,
) {
  const along: Point = [end[0] - start[0], end[1] - start[1]];
  const l = Math.hypot(...along);
  const u: Point = [along[0] / l, along[1] / l];
  const backStart: Point = [
    start[0] + out[0] * back - u[0] * flareStart,
    start[1] + out[1] * back - u[1] * flareStart,
  ];
  const backEnd: Point = [
    end[0] + out[0] * back + u[0] * flareEnd,
    end[1] + out[1] * back + u[1] * flareEnd,
  ];
  const profile: Point[] = [
    [0.32, 0.0],
    [0.14, 0.012],
    [0.02, 0.031],
    [0, 0.0345],
    [0.015, 0.0378],
    [0.07, 0.0396],
    [0.3, 0.0412],
    [1, top],
  ];
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    for (const [t, y] of profile) {
      const nose: Point = [start[0] + along[0] * f, start[1] + along[1] * f];
      const rear: Point = [
        backStart[0] + (backEnd[0] - backStart[0]) * f,
        backStart[1] + (backEnd[1] - backStart[1]) * f,
      ];
      const x = nose[0] + (rear[0] - nose[0]) * t;
      const z = nose[1] + (rear[1] - nose[1]) * t;
      position.push(x, y, z);
      uv.push(x, z);
    }
  }
  const n = profile.length;
  const flip = u[0] * out[1] - u[1] * out[0] < 0;
  const tri = (a: number, b: number, c: number) =>
    flip ? index.push(a, c, b) : index.push(a, b, c);
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j;
      const b = a + n;
      tri(a, a + 1, b);
      tri(b, a + 1, b + 1);
    }
  // Jaws.
  for (const [row, turn] of [
    [0, true],
    [steps, false],
  ] as const) {
    const base = position.length / 3;
    for (const [t, y] of [...profile, [1, 0] as Point]) {
      const s = row === 0 ? start : end;
      const r = row === 0 ? backStart : backEnd;
      const x = s[0] + (r[0] - s[0]) * t;
      const z = s[1] + (r[1] - s[1]) * t;
      position.push(x, y, z);
      uv.push(x + y, z);
    }
    for (let j = 1; j < n; j++)
      turn
        ? tri(base, base + j + 1, base + j)
        : tri(base, base + j, base + j + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function slab(shape: Shape, height: number, bevel: number) {
  const geometry = new ExtrudeGeometry(shape, {
    depth: height - bevel,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 4,
    bevelOffset: -bevel,
    curveSegments: 28,
  });
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, top - 0.0005 - bevel, 0);
  return geometry;
}

function corner(sx: number, sz: number) {
  // Drawn for the corner at (0,0) with the table towards +x, +y, then mirrored.
  const p = (x: number, y: number) =>
    new Vector2(sx * (halfL - x), sz * (halfW - y));
  const shape = new Shape();
  const c = -cornerHole.d;
  const reach = Math.sqrt(cornerHole.r ** 2 - (back - cornerHole.d) ** 2);
  const points: Vector2[] = [p(0.112, -back), p(c + reach, -back)];
  const from = Math.atan2(-back - c, reach);
  const to = Math.atan2(reach, -back - c) - Math.PI * 2;
  for (let i = 1; i <= 24; i++) {
    const a = from + ((to - from) * i) / 24;
    points.push(
      p(c + Math.cos(a) * cornerHole.r, c + Math.sin(a) * cornerHole.r),
    );
  }
  points.push(p(-back, 0.112), p(-outer, 0.112));
  const r = 0.1;
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI + (i / 12) * (Math.PI / 2);
    points.push(p(-outer + r + Math.cos(a) * r, -outer + r + Math.sin(a) * r));
  }
  points.push(p(0.112, -outer));
  shape.setFromPoints(points);
  return shape;
}

function side(sz: number) {
  const p = (x: number, y: number) => new Vector2(x, sz * (halfW - y));
  const reach = Math.sqrt(sideHole.r ** 2 - (back - sideHole.d) ** 2);
  const points: Vector2[] = [p(0.105, -back), p(reach, -back)];
  const from = Math.atan2(-back + sideHole.d, reach);
  const to = -Math.PI - from;
  for (let i = 1; i <= 24; i++) {
    const a = from + ((to - from) * i) / 24;
    points.push(
      p(Math.cos(a) * sideHole.r, -sideHole.d + Math.sin(a) * sideHole.r),
    );
  }
  points.push(p(-0.105, -back), p(-0.105, -outer), p(0.105, -outer));
  const shape = new Shape();
  shape.setFromPoints(points);
  return shape;
}

export const pocketCenters: { id: string; x: number; z: number }[] =
  poolTable.pockets.map(({ id, center }) => {
    const x = poolX(center.x);
    const z = poolZ(center.y);
    const corner = center.x !== halfL;
    return {
      id,
      x: x + (corner ? Math.sign(x) * cornerHole.d : 0),
      z: z + Math.sign(z) * (corner ? cornerHole.d : sideHole.d),
    };
  });

export function buildPoolTable(clothColor = "#0f5259") {
  const group = new Group();
  const add = (mesh: Mesh, cast = true) => {
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const felt = clothMaterial(clothColor, undefined, 0.12);
  felt.normalMap = tiled("wool-n", 9, 9, true);
  felt.normalScale.set(0.3, 0.3);
  felt.envMapIntensity = 0.3;
  const windows = felt.onBeforeCompile;
  felt.onBeforeCompile = (shader, renderer) => {
    windows.call(felt, shader, renderer);
    // The cushions hide the edges of the bed from the light.
    shader.fragmentShader = shader.fragmentShader.replace(
      "float brushed =",
      `vec2 toRail = vec2(${halfL.toFixed(4)}, ${halfW.toFixed(4)}) - abs(clothAt.xz);
       float nearRail = min(toRail.x, toRail.y);
       float bed = 1.0 - step(0.004, clothAt.y);
       diffuseColor.rgb *= 1.0 - bed * 0.5 * exp(-max(nearRail, 0.0) * 34.0);
       float brushed =`,
    );
  };
  felt.customProgramCacheKey = () => "pool-cloth";

  // Bed, with the pockets cut out.
  const bed = new Shape();
  const wide = 0.13;
  bed.moveTo(-halfL - wide, -halfW - wide);
  bed
    .lineTo(halfL + wide, -halfW - wide)
    .lineTo(halfL + wide, halfW + wide)
    .lineTo(-halfL - wide, halfW + wide)
    .closePath();
  for (const { x, z } of pocketCenters) {
    const hole = new HolePath();
    hole.absarc(
      x,
      -z,
      Math.abs(x) < 0.01 ? 0.0655 : 0.0715,
      0,
      Math.PI * 2,
      true,
    );
    bed.holes.push(hole);
  }
  const bedGeometry = new ShapeGeometry(bed, 40);
  bedGeometry.rotateX(-Math.PI / 2);
  add(new Mesh(bedGeometry, felt), false);

  for (const { start, end, inward } of poolTable.cushions) {
    const a: Point = [poolX(start.x), poolZ(start.y)];
    const b: Point = [poolX(end.x), poolZ(end.y)];
    const flare = (x: number) => (Math.abs(x - halfL) < 0.1 ? 0.016 : 0.042);
    const long = inward.x === 0;
    const mesh = new Mesh(
      cushionGeometry(
        a,
        b,
        [-inward.x, inward.y],
        long ? flare(start.x) : 0.042,
        long ? flare(end.x) : 0.042,
      ),
      felt,
    );
    add(mesh);
  }

  const wood = (turn: number) =>
    lacquer({
      map: tiled("rosewood", 0.42, 1.9, false, turn),
      color: "#b98d80",
      roughness: 0.4,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
    });
  const longWood = wood(0);
  const endWood = wood(Math.PI / 2);
  const railHeight = 0.05;
  for (const sz of [-1, 1])
    for (const sx of [-1, 1]) {
      const x0 = sx * 0.106;
      const x1 = sx * (halfL - 0.113);
      const shape = new Shape();
      const z0 = -sz * (halfW + back);
      const z1 = -sz * (halfW + outer);
      shape
        .moveTo(x0, z0)
        .lineTo(x1, z0)
        .lineTo(x1, z1)
        .lineTo(x0, z1)
        .closePath();
      const geometry = slab(shape, railHeight, 0.007);
      add(new Mesh(geometry, longWood));
    }
  for (const sx of [-1, 1]) {
    const shape = new Shape();
    shape
      .moveTo(sx * (halfL + back), -(halfW - 0.113))
      .lineTo(sx * (halfL + outer), -(halfW - 0.113))
      .lineTo(sx * (halfL + outer), halfW - 0.113)
      .lineTo(sx * (halfL + back), halfW - 0.113)
      .closePath();
    add(new Mesh(slab(shape, railHeight, 0.007), endWood));
  }
  const metal = lacquer({
    color: "#6f5a40",
    metalness: 1,
    roughness: 0.38,
    envMapIntensity: 1.1,
    clearcoat: 0.3,
    clearcoatRoughness: 0.3,
  });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      add(
        new Mesh(slab(corner(sx, sz), railHeight + 0.002, 0.006), metal),
      ).position.y = 0.0012;
  for (const sz of [-1, 1])
    add(new Mesh(slab(side(sz), railHeight + 0.002, 0.006), metal)).position.y =
      0.0012;

  // Leather pocket throats that fall away into the dark.
  const throat = lacquer({
    map: tiled("leather", 3, 1),
    color: "#9a7462",
    roughness: 0.7,
    side: DoubleSide,
  });
  const dark = new MeshBasicMaterial({ color: "#050304" });
  const rim = lacquer({
    map: tiled("leather", 6, 1),
    color: "#6b4a3c",
    roughness: 0.55,
    clearcoat: 0.4,
    clearcoatRoughness: 0.35,
  });
  for (const { x, z } of pocketCenters) {
    const r = Math.abs(x) < 0.01 ? sideHole.r : cornerHole.r;
    const tube = new Mesh(
      new CylinderGeometry(r - 0.001, r * 0.8, 0.13, 36, 1, true),
      throat,
    );
    tube.position.set(x, -0.028, z);
    add(tube, false);
    // A rolled leather lip, so that the hole reads as a hole.
    const lip = new Mesh(new TorusGeometry(r - 0.0045, 0.0052, 12, 56), rim);
    lip.rotation.x = Math.PI / 2;
    lip.position.set(x, 0.0335, z);
    lip.scale.z = 1.6;
    add(lip, false);
    const floor = new Mesh(
      new CylinderGeometry(r * 0.84, r * 0.8, 0.002, 28),
      dark,
    );
    floor.position.set(x, -0.092, z);
    add(floor, false);
  }

  // Mother-of-pearl sights.
  const pearl = lacquer({
    color: "#f2e9da",
    roughness: 0.18,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    iridescence: 0.7,
    iridescenceIOR: 1.6,
  });
  const sight = new CylinderGeometry(0.0095, 0.0095, 0.0014, 4);
  const spot = (x: number, z: number, long: boolean) => {
    const mesh = new Mesh(sight, pearl);
    mesh.position.set(x, top + 0.0003, z);
    mesh.scale.set(long ? 0.75 : 1.25, 1, long ? 1.25 : 0.75);
    add(mesh, false);
  };
  for (const sz of [-1, 1])
    for (const k of [1, 2, 3, 5, 6, 7])
      spot(-halfL + (k * L) / 8, sz * (halfW + 0.117), true);
  for (const sx of [-1, 1])
    for (const k of [1, 2, 3])
      spot(sx * (halfL + 0.117), -halfW + (k * W) / 4, false);

  // Apron and legs.
  const apron = new Mesh(
    new RoundedBoxGeometry(L + 0.32, 0.17, W + 0.32, 3, 0.02),
    longWood,
  );
  apron.castShadow = false;
  // The apron is a shell: hide its lid beneath the rails.
  apron.position.y = -0.185;
  add(apron, false);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const leg = new Mesh(
        new LatheGeometry(
          [
            [0.05, 0],
            [0.055, 0.02],
            [0.04, 0.05],
            [0.052, 0.12],
            [0.075, 0.24],
            [0.08, 0.32],
            [0.06, 0.38],
            [0.085, 0.4],
            [0.085, 0.56],
          ].map(([x, y]) => new Vector2(x, y)),
          24,
        ),
        longWood,
      );
      leg.position.set(sx * (halfL - 0.02), -0.82, sz * (halfW - 0.02));
      leg.name = "leg";
      add(leg, false);
    }
  // Spots, and the string the break is taken from.
  const mark = new MeshBasicMaterial({
    color: "#f4ecd6",
    transparent: true,
    opacity: 0.5,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  for (const x of [-L / 4, L / 4]) {
    const dot = new Mesh(
      new CylinderGeometry(0.0055, 0.0055, 0.0004, 20),
      mark,
    );
    dot.position.set(x, 0.0003, 0);
    group.add(dot);
  }
  // A cube of chalk, left on the rail.
  const chalk = new Group();
  const cube = new Mesh(
    new RoundedBoxGeometry(0.022, 0.02, 0.022, 2, 0.0015),
    matte({ color: "#2f67a8", roughness: 1 }),
  );
  const paper = new Mesh(
    new RoundedBoxGeometry(0.0224, 0.013, 0.0224, 2, 0.001),
    matte({ color: "#1c3f6e", roughness: 0.8 }),
  );
  paper.position.y = -0.003;
  cube.castShadow = paper.castShadow = true;
  chalk.add(cube, paper);
  chalk.position.set(0.52, top + 0.0105, halfW + 0.13);
  chalk.rotation.y = 0.5;
  group.add(chalk);
  return group;
}

export const ballColors: readonly string[] = [
  "#f4eedc",
  "#e9b01f",
  "#1f4fa3",
  "#c8261f",
  "#5b2a7e",
  "#e0691b",
  "#1c7a45",
  "#7c1d22",
  "#16151a",
  "#e9b01f",
  "#1f4fa3",
  "#c8261f",
  "#5b2a7e",
  "#e0691b",
  "#1c7a45",
  "#7c1d22",
];

export function paintBall(number: number, size = 1024) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size / 2;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("No 2D canvas");
  const color = ballColors[number] as string;
  const ivory = "#f4eedc";
  c.fillStyle = number > 8 ? ivory : color;
  c.fillRect(0, 0, size, size / 2);
  if (number > 8) {
    c.fillStyle = color;
    c.fillRect(0, size * 0.137, size, size * 0.226);
  }
  if (number === 0) {
    // One small mark, so that spin can be read.
    for (const x of [0.25, 0.75]) {
      c.fillStyle = "#b8443a";
      c.beginPath();
      c.arc(size * x, size / 4, size * 0.014, 0, 7);
      c.fill();
    }
  } else {
    for (const x of [0.25, 0.75]) {
      c.fillStyle = ivory;
      c.beginPath();
      c.arc(size * x, size / 4, size * 0.071, 0, 7);
      c.fill();
      c.fillStyle = "#16151a";
      c.font = `600 ${size * (number > 9 ? 0.082 : 0.098)}px Bodoni, Georgia, serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(String(number), size * x, size * 0.254);
      if (number === 6 || number === 9)
        c.fillRect(
          size * x - size * 0.022,
          size * 0.293,
          size * 0.044,
          size * 0.006,
        );
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function buildBalls() {
  const geometry = new SphereGeometry(ballRadius, 48, 32);
  return Array.from({ length: 16 }, (_, number) => {
    const mesh = new Mesh(
      geometry,
      lacquer({
        map: paintBall(number),
        roughness: 0.22,
        clearcoat: 1,
        clearcoatRoughness: 0.02,
        envMapIntensity: 1.15,
      }),
    );
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  });
}

export const cueLength = 1.45;
/** A cue lying along +x, with the tip at the origin and the butt at +x. */
export function buildCue() {
  const group = new Group();
  const part = (
    from: number,
    to: number,
    r0: number,
    r1: number,
    material: ReturnType<typeof lacquer>,
  ) => {
    const mesh = new Mesh(
      new CylinderGeometry(r1, r0, to - from, 28),
      material,
    );
    mesh.rotation.z = -Math.PI / 2;
    mesh.position.x = (from + to) / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const maple = lacquer({
    map: tiled("walnut", 0.6, 3, false, Math.PI / 2),
    color: "#ffe9c4",
    roughness: 0.4,
    clearcoat: 0.7,
    clearcoatRoughness: 0.2,
  });
  const rosewood = lacquer({
    map: tiled("rosewood", 0.5, 0.4, false, 0),
    color: "#b06a5a",
    roughness: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
  const ivory = lacquer({ color: "#f3ecda", roughness: 0.3, clearcoat: 0.6 });
  const ink = lacquer({
    color: "#19161c",
    roughness: 0.35,
    clearcoat: 0.8,
    clearcoatRoughness: 0.15,
  });
  part(
    0,
    0.004,
    0.0056,
    0.0062,
    lacquer({ color: "#3b6ea5", roughness: 0.95 }),
  );
  part(0.004, 0.026, 0.0063, 0.0065, ivory);
  part(0.026, 0.74, 0.0065, 0.0102, maple);
  part(0.74, 0.752, 0.0104, 0.0106, brass());
  part(0.752, 0.98, 0.0106, 0.0125, rosewood);
  part(0.98, 0.986, 0.0127, 0.0127, brass());
  part(0.986, 1.26, 0.0126, 0.0142, ink);
  part(1.26, 1.266, 0.0144, 0.0144, brass());
  part(1.266, 1.42, 0.0143, 0.0152, rosewood);
  part(
    1.42,
    cueLength,
    0.0153,
    0.0138,
    lacquer({ color: "#141014", roughness: 0.9 }),
  );
  return group;
}

const tumble = new Quaternion();
const turnedBy = new Euler();
/** A natural-looking resting pose, different for every ball. */
export function ballPose(ball: Mesh, number: number) {
  ball.quaternion.setFromEuler(
    turnedBy.set(1 + number * 0.7, number * 2.1 + 0.4, 0.35 * number),
  );
  // Bring a number roughly towards the player.
  ball.quaternion.premultiply(tumble.setFromEuler(turnedBy.set(0.5, 0, 0)));
}
