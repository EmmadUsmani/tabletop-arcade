import { CanvasTexture, CylinderGeometry, Group, Mesh, SRGBColorSpace, Vector2 } from "three";
import { lacquer, matte, surface, tiled, underWindows } from "../stage/materials";
import { MeshPhysicalMaterial, Color } from "three";
import { drawSuit } from "./cards";
import { arcProfile, panel, roundedPath, sweep } from "./shapes";

/** Size of the cloth in metres. The dealer stands at the far (negative z) side. */
export const cloth = { width: 2.9, depth: 1.34, radius: 0.6 };
/** Seat 0 is you, at the near rail. The others sit along the far side. */
export const youSpot = { x: 0, z: 0.36 };
const farSpots: [number, number, number][] = [
  // x, z, turn towards the middle
  [0.62, -0.3, -0.08],
  [-0.62, -0.3, 0.08],
  [1.02, -0.2, -0.2],
  [-1.02, -0.2, 0.2],
  [1.27, 0.1, -0.62],
  [-1.27, 0.1, 0.62],
];
export function farSpot(index: number) {
  const [x, z, turn] = farSpots[index % farSpots.length] as [number, number, number];
  return { x, z, turn };
}
export const dealerSpot = { x: 0, z: -0.42 };
export const shoeSpot = { x: 0.36, z: -0.52 };
export const discardSpot = { x: -0.36, z: -0.52 };

export function clothMaterial(color: string, print?: CanvasTexture, sheen = 0.5) {
  const material = new MeshPhysicalMaterial({
    color: print ? "#ffffff" : color,
    map: print ?? null,
    roughness: 0.94,
    normalMap: surface("wool-n", true),
    normalScale: new Vector2(0.55, 0.55),
    sheen,
    sheenRoughness: 0.55,
    sheenColor: new Color(color).lerp(new Color("#ffffff"), 0.35),
    envMapIntensity: 0.55,
  });
  return underWindows(
    material,
    (shader) => {
      // The nap: broad brushed streaks, and fibres that catch raking light.
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          float clothHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float clothNoise(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(clothHash(i), clothHash(i + vec2(1, 0)), f.x), mix(clothHash(i + vec2(0, 1)), clothHash(i + vec2(1, 1)), f.x), f.y);
          }`,
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          vec3 clothAt = cameraPosition - vViewPosition * mat3(viewMatrix);
          float brushed = clothNoise(clothAt.xz * vec2(5.0, 1.6)) * 0.6 + clothNoise(clothAt.xz * vec2(19.0, 5.0)) * 0.4;
          float fibre = clothNoise(clothAt.xz * 520.0) * 0.6 + clothNoise(clothAt.xz * 1300.0) * 0.4;
          diffuseColor.rgb *= 0.9 + brushed * 0.17 + (fibre - 0.5) * 0.2;`,
        );
    },
    "cloth",
  );
}

function printCloth() {
  const px = 1100;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(cloth.width * px);
  canvas.height = Math.round(cloth.depth * px);
  const c = canvas.getContext("2d");
  if (!c) throw new Error("No 2D canvas");
  c.fillStyle = "#13543f";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.setTransform(px, 0, 0, px, canvas.width / 2, canvas.height / 2);
  const gold = "rgb(222 184 106 / 0.86)";
  const pale = "rgb(238 226 190 / 0.8)";
  c.strokeStyle = gold;
  c.lineWidth = 0.007;
  const w = cloth.width;
  const d = cloth.depth;
  c.beginPath();
  c.roundRect(-w / 2 + 0.05, -d / 2 + 0.05, w - 0.1, d - 0.1, cloth.radius - 0.05);
  c.stroke();
  c.lineWidth = 0.0025;
  c.beginPath();
  c.roundRect(-w / 2 + 0.064, -d / 2 + 0.064, w - 0.128, d - 0.128, cloth.radius - 0.064);
  c.stroke();
  // Lettering on two shallow arcs across the middle.
  const curved = (text: string, size: number, radius: number, y: number, fill: string, spacing: number) => {
    c.font = `${size}px Limelight, serif`;
    c.fillStyle = fill;
    c.textAlign = "center";
    c.textBaseline = "middle";
    const widths = [...text].map((letter) => c.measureText(letter).width + spacing);
    const total = widths.reduce((a, b) => a + b, 0);
    let at = -total / 2;
    for (const [i, letter] of [...text].entries()) {
      const mid = at + (widths[i] as number) / 2;
      const a = mid / radius;
      c.save();
      c.translate(Math.sin(a) * radius, y + (1 - Math.cos(a)) * -radius);
      c.rotate(-a);
      c.fillText(letter, 0, 0);
      c.restore();
      at += widths[i] as number;
    }
  };
  curved("BLACKJACK PAYS 3 TO 2", 0.085, 2.6, 0.03, gold, 0.014);
  curved("DEALER STANDS ON ALL 17s", 0.036, 2.6, 0.108, pale, 0.009);
  for (const side of [-1, 1])
    for (const [k, suit] of (["spades", "hearts", "clubs", "diamonds"] as const).entries()) {
      c.fillStyle = gold;
      drawSuit(c, suit, side * (0.76 + k * 0.066), -0.032 - k * 0.012, 0.036, side * -0.2);
    }
  // Betting circles: one for you, one for each seat opposite.
  const circle = (x: number, z: number, r: number) => {
    c.strokeStyle = gold;
    c.lineWidth = 0.006;
    c.beginPath();
    c.arc(x, z, r, 0, 7);
    c.stroke();
    c.lineWidth = 0.002;
    c.beginPath();
    c.arc(x, z, r - 0.011, 0, 7);
    c.stroke();
  };
  circle(0, 0.235, 0.062);
  for (let i = 0; i < 6; i++) {
    const { x, z, turn } = farSpot(i);
    circle(x + Math.sin(turn) * 0.135, z + Math.cos(turn) * 0.135, 0.044);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 16;
  // Panel UVs are metres from the middle.
  texture.repeat.set(1 / cloth.width, 1 / cloth.depth);
  texture.offset.set(0.5, 0.5);
  return texture;
}

export const brass = () => lacquer({ color: "#d8a24c", metalness: 1, roughness: 0.24, envMapIntensity: 1.3 });

export function buildBlackjackTable() {
  const group = new Group();
  const add = (mesh: Mesh, cast = true) => {
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const edge = roundedPath(cloth.width, cloth.depth, cloth.radius);

  const felt = clothMaterial("#13543f", printCloth());
  const feltGeometry = panel(edge);
  add(new Mesh(feltGeometry, felt), false);
  // Weave UVs are separate from the print, so scale the normal map itself.
  felt.normalMap = tiled("wool-n", 9, 9, true);

  // Brass bead, lacquered racetrack, second bead, padded leather rail.
  add(new Mesh(sweep(edge, arcProfile(0.004, 0, 0.0055, Math.PI, 0, 8)), brass()));
  const wood = lacquer({
    map: tiled("rosewood", 1.1, 5.4),
    color: "#c98a78",
    roughness: 0.42,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  });
  add(
    new Mesh(
      sweep(edge, [[0.008, 0.001], [0.0095, 0.006], [0.013, 0.0085], [0.05, 0.0095], [0.092, 0.0085], [0.096, 0.006]]),
      wood,
    ),
  );
  add(new Mesh(sweep(edge, arcProfile(0.1, 0.004, 0.0055, Math.PI, 0, 8)), brass()));
  const leather = lacquer({
    map: tiled("leather", 3.4, 3.4),
    normalMap: tiled("leather-n", 3.4, 3.4, true),
    normalScale: new Vector2(0.8, 0.8),
    roughnessMap: tiled("leather-r", 3.4, 3.4, true),
    color: "#c9827a",
    roughness: 0.72,
    clearcoat: 0.25,
    clearcoatRoughness: 0.42,
  });
  const pad: [number, number][] = [];
  for (let i = 0; i <= 22; i++) {
    const a = Math.PI * 1.08 - (i / 22) * Math.PI * 1.35;
    pad.push([0.178 + Math.cos(a) * 0.074, 0.004 + Math.sin(a) * 0.05]);
  }
  add(new Mesh(sweep(edge, pad), leather));
  // Piping and stitches along the crown.
  add(new Mesh(sweep(edge, arcProfile(0.116, 0.032, 0.0032, Math.PI * 1.2, -0.2, 6)), lacquer({ color: "#5b1c22", roughness: 0.6 })), false);
  // Apron.
  add(
    new Mesh(
      sweep(edge, [[0.2, -0.03], [0.2, -0.05], [0.18, -0.06], [0.18, -0.22], [0.2, -0.23], [0.2, -0.26], [0.12, -0.27]], true),
      wood,
    ),
  );
  // Cup holders sunk in the racetrack.
  const cup = brass();
  const inside = matte({ color: "#1a1410", roughness: 0.8 });
  for (const [x, z] of [[-0.62, 0.722], [0.62, 0.722], [0.86, -0.722], [-0.86, -0.722]] as const) {
    const lip = new Mesh(new CylinderGeometry(0.036, 0.036, 0.004, 40), cup);
    lip.position.set(x, 0.0105, z);
    add(lip);
    const well = new Mesh(new CylinderGeometry(0.0305, 0.0305, 0.0045, 40), inside);
    well.position.set(x, 0.0107, z);
    add(well, false);
  }
  return group;
}
