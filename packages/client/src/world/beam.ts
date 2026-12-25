import {
  Color,
  DataTexture,
  NearestFilter,
  RedFormat,
  Vector2,
  Vector3,
} from "three";

/**
 * The light that comes in through the carriage windows. The world shader and
 * the table's materials both run this exact function: a point follows the
 * light back to the window wall, is lit only if it left through glass, and
 * darkens when a tree on the scenery strip is in the way.
 */
export const beam = {
  uBeamDir: { value: new Vector3(0.25, -0.5, 0.8) },
  uBeamColor: { value: new Color("#ffb45e") },
  uBeamPower: { value: 1 },
  /** Window wall z, tile width in metres, glass centre and half size. */
  uBeamWallZ: { value: -1.9 },
  uBeamTile: { value: 1.47 },
  uBeamOffset: { value: 0 },
  uBeamGlass: { value: new Vector2(0.53, 0.45) },
  uBeamGlassY: { value: 0.75 },
  uBeamTrees: { value: null as DataTexture | null },
  /** Texels per metre and scroll of the nearest scenery strip. */
  uBeamTreeScale: { value: 120 },
  uBeamTreeScroll: { value: 0 },
};

export const beamPars = /* glsl */ `
uniform vec3 uBeamDir;
uniform vec3 uBeamColor;
uniform float uBeamPower;
uniform float uBeamWallZ;
uniform float uBeamTile;
uniform float uBeamOffset;
uniform vec2 uBeamGlass;
uniform float uBeamGlassY;
uniform sampler2D uBeamTrees;
uniform float uBeamTreeScale;
uniform float uBeamTreeScroll;
float beamTree(float column) {
  float at = column / 2048.0;
  // A wide, cheap blur: leaves far outside never throw a hard edge.
  float sum = 0.0;
  for (int i = -3; i <= 3; i++) sum += texture2D(uBeamTrees, vec2(fract(at + float(i) * 0.0021), 0.5)).r;
  return sum / 7.0;
}
float windowBeam(vec3 p) {
  float back = (p.z - uBeamWallZ) / max(0.05, uBeamDir.z);
  vec2 at = p.xy - uBeamDir.xy * back;
  float soft = 0.02 + back * 0.028;
  float cell = abs(fract((at.x + uBeamOffset) / uBeamTile) - 0.5) * uBeamTile;
  float gx = 1.0 - smoothstep(uBeamGlass.x - soft, uBeamGlass.x + soft, cell);
  float gy = 1.0 - smoothstep(uBeamGlass.y - soft, uBeamGlass.y + soft, abs(at.y - uBeamGlassY));
  float height = beamTree(at.x * uBeamTreeScale + uBeamTreeScroll);
  float reach = clamp((at.y - uBeamGlassY) / uBeamGlass.y * 0.5 + 0.5, 0.0, 1.0);
  float tree = smoothstep(reach * 0.75 + 0.1, reach * 0.75 + 0.42, height);
  return gx * gy * (1.0 - tree * 0.9);
}
`;

/** Height of the nearest scenery in each column, as a one-row texture. */
export function treeLine(
  pixels: Uint8ClampedArray,
  width: number,
  top: number,
  height: number,
) {
  const line = new Uint8Array(width);
  for (let x = 0; x < width; x++)
    for (let y = 0; y < height; y++)
      if (pixels[((top + y) * width + x) * 4]) {
        line[x] = Math.round((1 - y / height) * 255);
        break;
      }
  const texture = new DataTexture(line, width, 1, RedFormat);
  texture.magFilter = texture.minFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}
