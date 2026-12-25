import { airHockeyTable } from "@tabletop-arcade/shared";
import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Vector2,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { lacquer, matte } from "../stage/materials";
import { roundedPath, sweep } from "./shapes";

const { width, length, goalWidth, puckRadius, malletRadius } = airHockeyTable;
export const halfRinkL = length / 2;
export const halfRinkW = width / 2;
/** The rink runs along the carriage: seat 0 plays from +x. */
export const hockeyX = (y: number) => y;
export const hockeyZ = (x: number) => -x;

function printRink() {
  const px = 1000;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(length * px);
  canvas.height = Math.round(width * px);
  const c = canvas.getContext("2d");
  if (!c) throw new Error("No 2D canvas");
  c.fillStyle = "#f3efe2";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.setTransform(px, 0, 0, px, canvas.width / 2, canvas.height / 2);
  const orange = "#e2622c";
  const teal = "#1f8d8c";
  const gold = "#e5a92f";
  // Three nested bands bend around each end, like the stripes on the carriage.
  for (const [sx, main] of [
    [1, orange],
    [-1, teal],
  ] as const) {
    c.save();
    c.scale(sx, 1);
    for (const [r, w, color] of [
      [0.47, 0.034, main],
      [0.425, 0.02, gold],
      [0.393, 0.01, main],
    ] as const) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      c.arc(halfRinkL, 0, r, Math.PI / 2, Math.PI * 1.5);
      c.stroke();
    }
    c.fillStyle = main;
    c.globalAlpha = 0.14;
    c.beginPath();
    c.arc(halfRinkL, 0, 0.38, Math.PI / 2, Math.PI * 1.5);
    c.fill();
    c.globalAlpha = 1;
    c.restore();
  }
  c.fillStyle = gold;
  c.fillRect(-0.02, -halfRinkW, 0.04, width);
  c.fillStyle = orange;
  c.fillRect(0.028, -halfRinkW, 0.01, width);
  c.fillStyle = teal;
  c.fillRect(-0.038, -halfRinkW, 0.01, width);
  c.fillStyle = "#f3efe2";
  c.beginPath();
  c.arc(0, 0, 0.2, 0, 7);
  c.fill();
  // The house badge at centre: a wheel with a sun in it.
  for (const [r, w, color] of [
    [0.2, 0.016, gold],
    [0.176, 0.008, teal],
  ] as const) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.arc(0, 0, r, 0, 7);
    c.stroke();
  }
  for (let k = 0; k < 24; k++) {
    c.save();
    c.rotate((k / 24) * Math.PI * 2);
    c.fillStyle = k % 2 ? orange : gold;
    c.beginPath();
    c.moveTo(0.066, -0.009);
    c.lineTo(0.158, -0.017);
    c.lineTo(0.158, 0.017);
    c.lineTo(0.066, 0.009);
    c.fill();
    c.restore();
  }
  c.strokeStyle = teal;
  c.lineWidth = 0.007;
  c.beginPath();
  c.arc(0, 0, 0.055, 0, 7);
  c.stroke();
  // Air holes, one inch apart.
  c.fillStyle = "rgb(60 58 66 / 0.55)";
  for (let x = -40; x <= 40; x++)
    for (let y = -23; y <= 23; y++) {
      c.beginPath();
      c.arc(x * 0.0254, y * 0.0254, 0.00115, 0, 7);
      c.fill();
    }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

export function buildHockeyTable() {
  const group = new Group();
  const add = (mesh: Mesh, cast = true) => {
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const sheet = lacquer({
    map: printRink(),
    roughness: 0.34,
    clearcoat: 0.85,
    clearcoatRoughness: 0.09,
    envMapIntensity: 0.85,
  });
  const windows = sheet.onBeforeCompile;
  sheet.onBeforeCompile = (shader, renderer) => {
    windows.call(sheet, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
      vec3 rinkAt = cameraPosition - vViewPosition * mat3(viewMatrix);
      vec2 toRail = vec2(${halfRinkL.toFixed(4)}, ${halfRinkW.toFixed(4)}) - abs(rinkAt.xz);
      diffuseColor.rgb *= 1.0 - 0.45 * exp(-max(0.0, min(toRail.x, toRail.y)) * 30.0);`,
    );
  };
  sheet.customProgramCacheKey = () => "rink";
  const bed = new Mesh(new PlaneGeometry(length, width), sheet);
  bed.rotation.x = -Math.PI / 2;
  add(bed, false);

  const chrome = lacquer({
    color: "#e3e6ea",
    metalness: 1,
    roughness: 0.16,
    envMapIntensity: 1.25,
  });
  const bumper = lacquer({
    color: "#f0ead8",
    roughness: 0.3,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });
  const cabinet = lacquer({
    color: "#15606a",
    roughness: 0.34,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
  const stripe = lacquer({
    color: "#e2622c",
    roughness: 0.35,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  });
  const gold = lacquer({
    color: "#e5a92f",
    roughness: 0.35,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  });
  const thick = 0.022;
  const high = 0.036;
  // Rails: a pale bumper that the puck meets, capped with polished metal.
  const rail = (x: number, z: number, w: number, d: number) => {
    const base = new Mesh(new BoxGeometry(w, high, d), bumper);
    base.position.set(x, high / 2 - 0.001, z);
    add(base);
    const cap = new Mesh(
      new RoundedBoxGeometry(
        w + (w > d ? 0 : 0.014),
        0.013,
        d + (w > d ? 0.014 : 0),
        4,
        0.006,
      ),
      chrome,
    );
    cap.position.set(
      x + (w > d ? 0 : Math.sign(x) * 0.007),
      high + 0.003,
      z + (w > d ? Math.sign(z) * 0.007 : 0),
    );
    add(cap);
  };
  for (const s of [-1, 1])
    rail(0, s * (halfRinkW + thick / 2), length + thick * 2, thick);
  const endPiece = (width - goalWidth) / 2;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      rail(
        sx * (halfRinkL + thick / 2),
        sz * (goalWidth / 2 + endPiece / 2),
        thick,
        endPiece,
      );
  // Goals: a dark slot under a coloured hood, lit from inside when scored on.
  const black = new MeshBasicMaterial({ color: "#070508" });
  const goalLights: Mesh[] = [];
  for (const [index, sx] of [1, -1].entries()) {
    const slot = new Mesh(new BoxGeometry(0.1, 0.03, goalWidth), black);
    slot.position.set(sx * (halfRinkL + 0.052), -0.0145, 0);
    add(slot, false);
    const hood = new Mesh(
      new RoundedBoxGeometry(0.1, 0.02, goalWidth + 0.05, 4, 0.008),
      index === 0 ? stripe : cabinet,
    );
    hood.position.set(sx * (halfRinkL + 0.056), high + 0.012, 0);
    add(hood);
    const backdrop = new Mesh(new BoxGeometry(0.004, high, goalWidth), black);
    backdrop.position.set(sx * (halfRinkL + 0.05), high / 2, 0);
    add(backdrop, false);
    const strip = new Mesh(
      new BoxGeometry(0.004, 0.006, goalWidth - 0.03),
      new MeshBasicMaterial({ color: index === 0 ? "#ff7a35" : "#43d8cf" }),
    );
    strip.position.set(sx * (halfRinkL + 0.004), high + 0.004, 0);
    group.add(strip);
    goalLights.push(strip);
  }
  // Cabinet: a rounded tub with the carriage's stripes run around it.
  const path = roundedPath(length + 0.16, width + 0.16, 0.12);
  add(
    new Mesh(
      sweep(path, [
        [-0.062, 0.03],
        [-0.02, 0.034],
        [0.012, 0.03],
        [0.03, 0.012],
        [0.034, -0.02],
      ]),
      cabinet,
    ),
  );
  add(
    new Mesh(
      sweep(path, [
        [0.034, -0.02],
        [0.034, -0.07],
      ]),
      cabinet,
    ),
  );
  add(
    new Mesh(
      sweep(
        path,
        [
          [0.0345, -0.07],
          [0.036, -0.071],
          [0.036, -0.099],
          [0.0345, -0.1],
        ],
        true,
      ),
      stripe,
    ),
  );
  add(
    new Mesh(
      sweep(
        path,
        [
          [0.0345, -0.105],
          [0.036, -0.106],
          [0.036, -0.122],
          [0.0345, -0.123],
        ],
        true,
      ),
      gold,
    ),
  );
  add(
    new Mesh(
      sweep(path, [
        [0.034, -0.02],
        [0.034, -0.26],
        [0.0, -0.3],
      ]),
      cabinet,
    ),
  );
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const leg = new Mesh(new CylinderGeometry(0.05, 0.035, 0.52, 28), chrome);
      leg.position.set(sx * (halfRinkL - 0.12), -0.54, sz * (halfRinkW - 0.1));
      leg.name = "leg";
      add(leg, false);
    }
  return { group, goalLights };
}

export function buildPuck() {
  const h = 0.0085;
  const r = puckRadius;
  const profile = [
    [0, h - 0.0012],
    [r * 0.6, h - 0.0012],
    [r * 0.64, h],
    [r - 0.002, h],
    [r - 0.0004, h - 0.001],
    [r, h - 0.0025],
    [r, 0.0025],
    [r - 0.001, 0.0008],
    [r - 0.003, 0],
    [0, 0],
  ];
  const mesh = new Mesh(
    new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)).reverse(), 56),
    lacquer({
      color: "#d8281e",
      roughness: 0.22,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      emissive: "#ff2a10",
      emissiveIntensity: 0.1,
    }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  const ring = new Mesh(
    new CylinderGeometry(r * 0.44, r * 0.44, 0.0006, 40),
    lacquer({ color: "#f6eedd", roughness: 0.3, clearcoat: 1 }),
  );
  ring.position.y = h - 0.0009;
  mesh.add(ring);
  const middle = new Mesh(
    new CylinderGeometry(r * 0.3, r * 0.3, 0.0006, 40),
    mesh.material,
  );
  middle.position.y = h - 0.0006;
  mesh.add(middle);
  return mesh;
}

export function buildMallet(color: string) {
  const r = malletRadius;
  const profile = [
    [0, 0.076],
    [0.016, 0.0755],
    [0.0235, 0.0725],
    [0.027, 0.066],
    [0.0265, 0.058],
    [0.023, 0.05],
    [0.0225, 0.042],
    [0.026, 0.034],
    [0.037, 0.028],
    [0.054, 0.0255],
    [0.066, 0.0265],
    [r - 0.012, 0.0295],
    [r - 0.004, 0.029],
    [r - 0.0006, 0.0255],
    [r, 0.02],
    [r, 0.006],
    [r - 0.002, 0.003],
    [0, 0.003],
  ];
  const group = new Group();
  const body = new Mesh(
    new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)).reverse(), 72),
    lacquer({
      color,
      roughness: 0.26,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.1,
    }),
  );
  body.castShadow = body.receiveShadow = true;
  const felt = new Mesh(
    new CylinderGeometry(r - 0.004, r - 0.004, 0.003, 48),
    matte({ color: "#20202a", roughness: 1 }),
  );
  felt.position.y = 0.0016;
  group.add(body, felt);
  return group;
}
