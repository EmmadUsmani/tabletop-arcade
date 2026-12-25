import {
  BufferGeometry,
  Color,
  DataTexture,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  GLSL3,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import type { Country, Sheet } from "./art";
import { beam, beamPars } from "./beam";
import {
  type CarriageName,
  fillPalette,
  type HourName,
  hours,
  rampCount,
  toneCount,
} from "./ramps";

/** One carriage and the camera that looks at it, in art pixels and metres. */
export type WorldView = {
  /** Flat views show the side wall square on. Deep views look along the car. */
  deep: boolean;
  /** 0 to 1: how far a flat view has dissolved into a deep one. */
  depth?: number;
  eye: Vector3;
  yaw: number;
  pitch: number;
  /** Focal length in art pixels. */
  focal: number;
  /** Flat views: which wall column is centred, and the screen row of its top. */
  wallCenter: number;
  wallTop: number;
  /** Screen row (from the top) where the scenery strips end. */
  land: number;
  /** Deep views: how far to lift the horizon, so the windows show the view. */
  horizon?: number;
  /** Extra downward shift of the whole flat picture, for camera moves. */
  shiftX: number;
  shiftY: number;
};

export type SpriteDraw = {
  sheet: Sheet;
  /** Cell in the sheet. */
  u: number;
  v: number;
  w: number;
  h: number;
  /** Top-left corner in art pixels. */
  x: number;
  y: number;
  flip?: boolean;
  /** Where it stands in the carriage, for the light. */
  at?: Vector3;
  /** 0 to 1. Dissolves through the dither pattern. */
  fade?: number;
  /** Added to every tone. */
  lift?: number;
  unlit?: boolean;
  scale?: number;
  /** Swaps one ramp for another, for example a coat colour. */
  swap?: [number, number];
  /** Uses the dyes of the second (1) or third (2) carriage. */
  bank?: 0 | 1 | 2;
};

const common = /* glsl */ `
precision highp float;
precision highp int;
uniform sampler2D uPalette;
uniform vec3 uLampAt;
uniform float uLampPower;
uniform float uFill;
uniform float uFlash;
${beamPars.replaceAll("texture2D", "texture")}
float bayer(ivec2 p) {
  int x = p.x & 3; int y = p.y & 3;
  int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
  return (float(m[y * 4 + x]) + 0.5) / 16.0 - 0.5;
}
vec4 ink(int ramp, float tone) {
  int t = int(clamp(floor(tone + 0.5), 0.0, 7.0));
  return vec4(texelFetch(uPalette, ivec2(t, ramp), 0).rgb, 1.0);
}
// The same lamp and the same window beam that light the real table, turned
// into steps up and down a ramp.
float lightTone(vec3 p, vec3 n, float beamAmount) {
  vec3 to = uLampAt - p;
  float d2 = dot(to, to);
  float lamp = uLampPower * max(0.0, dot(n, to / sqrt(d2)) * 0.75 + 0.25) * 2.3 / (0.75 + d2);
  float sun = uBeamPower * beamAmount;
  float light = uFill + lamp + sun + uFlash;
  return 1.75 * log2(max(light, 0.09));
}
`;

const quadVertex = /* glsl */ `
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const roomFragment = /* glsl */ `
${common}
uniform int uMode;
uniform vec2 uRes;
uniform bool uDeep;
uniform float uDepth;
uniform vec3 uEye;
uniform vec2 uTurn;
uniform float uFocal;
uniform vec4 uFlat; // wall centre column, wall top row, land row, wall depth
uniform vec2 uShift;
uniform vec3 uBoxMin;
uniform vec3 uBoxMax;
uniform float uWallScale;
uniform float uWallTopY;
uniform float uEndScale;
uniform float uWallTiles;
uniform sampler2D uWall;
uniform sampler2D uEnd;
uniform bool uHasEnd;
uniform sampler2D uFloor;
uniform int uFloorCell;
uniform sampler2D uCountry;
uniform vec4 uScroll;
uniform float uClock;
uniform vec4 uOrb; // sun or moon: column, row, radius, tone
uniform float uTunnel;
uniform float uRain;
uniform vec4 uEnvLamps[3]; // x, z, radius, power, hung at the lamp's height
uniform vec4 uTableBox; // half width, half depth of the table on the floor, z centre
out vec4 outColor;

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

vec4 country(ivec2 px, int column, float side) {
  int land = int(uFlat.z);
  if (uTunnel > 0.0) {
    // Brick, with a service light every so often.
    int c = column + int(uScroll.w) * int(side);
    int course = (px.y / 5);
    bool mortar = px.y % 5 == 0 || ((c + (course & 1) * 6) % 12) == 0;
    int gap = ((c % 420) + 420) % 420;
    float near = 1.0 - clamp(abs(float(gap) - 210.0) / 120.0, 0.0, 1.0);
    float dy = float(px.y - (land - 78));
    if (abs(float(gap) - 210.0) < 5.0 && abs(dy) < 3.0) return ink(32, 7.0);
    return ink(49, (mortar ? 0.6 : 1.7) + near * near * 4.5 * exp(-abs(dy) * 0.02) + bayer(px));
  }
  for (int k = 3; k >= 0; k--) {
    int row = px.y - (land - 128);
    if (row >= 128 && k == 3) row = 127;
    if (row < 0 || row >= 128) continue;
    float scroll = k == 3 ? uScroll.w : k == 2 ? uScroll.z : k == 1 ? uScroll.y : uScroll.x;
    int c = column + int(floor(scroll * side));
    c = ((c % 2048) + 2048) % 2048;
    vec3 t = texelFetch(uCountry, ivec2(c, k * 128 + row), 0).rgb * 255.0;
    int ramp = int(t.r + 0.5);
    if (ramp == 0) continue;
    float tone = t.g / 32.0;
    // Water glitters by stepping its palette, as old adventure games did.
    if (ramp == 47) tone += (tone > 4.5 && sin(float(c) * 0.7 + float(row) * 1.9 + floor(uClock * 5.0) * 1.3) > 0.55) ? -2.5 : 0.0;
    if (ramp == 50) tone += hash(vec2(c / 3, row / 3)) > 0.93 && sin(uClock * 1.3 + float(c)) > 0.7 ? -3.0 : 0.0;
    return ink(ramp, tone);
  }
  vec2 orb = vec2(float(column) - uOrb.x * side, float(px.y) - uOrb.y);
  float r = length(orb + vec2(0.5));
  if (r < uOrb.z) return ink(51, uOrb.w);
  // The sky steps through sixteen tones, dithered where they meet.
  float t = clamp((float(px.y) - float(land - 210)) / 176.0, 0.0, 1.0);
  t = t * 15.0 + bayer(px) * 1.1 - max(0.0, 1.0 - (r - uOrb.z) / 46.0) * -1.8;
  if (uOrb.w > 5.5) {
    vec2 cell = floor(vec2(float(column) / 9.0, float(px.y) / 9.0));
    float h = hash(cell);
    ivec2 star = ivec2(cell * 9.0) + ivec2(int(h * 311.0) % 9, int(h * 773.0) % 9);
    if (h > 0.86 && star == ivec2(column, px.y) && t < 10.0) return ink(51, 3.0 + 4.0 * fract(h * 57.0 + uClock * 0.15));
  }
  return t < 7.5 ? ink(40, t) : ink(41, t - 8.0);
}

vec4 rain(ivec2 px, vec4 color) {
  if (uRain <= 0.0) return color;
  // Streaks on the glass, blown back by the speed of the train.
  float lane = float(px.y) + float(px.x) * 0.18;
  float id = floor(lane / 7.0);
  float speed = 40.0 + 60.0 * hash(vec2(id, 1.0));
  float at = float(px.x) * 1.0 - uClock * speed + hash(vec2(id, 2.0)) * 400.0;
  float along = mod(at, 130.0);
  if (int(mod(lane, 7.0)) == int(hash(vec2(id, floor(at / 130.0))) * 7.0) && along < 5.0 + 9.0 * hash(vec2(id, 5.0)))
    return mix(color, ink(47, along < 3.0 ? 6.0 : 4.0), 0.55);
  return color;
}

int smaller(float scale, float distance, float facing) {
  // Which redrawn size fits: how many texels one screen pixel covers.
  float texels = scale * distance / uFocal / max(0.12, facing);
  return clamp(int(floor(log2(max(1.0, texels)) + 0.62)), 0, 4);
}

vec4 art(sampler2D sheet, ivec2 at, int lod, vec3 p, vec3 face, vec3 side, float beamAmount, ivec2 ditherAt, out bool hole) {
  vec3 t = texelFetch(sheet, at >> lod, lod).rgb * 255.0;
  int ramp = int(t.r + 0.5);
  hole = ramp == 0;
  if (hole) return vec4(0.0);
  float tone = t.g / 32.0;
  if (ramp >= 32) return ink(ramp, tone);
  float packed = floor(t.b + 0.5);
  vec2 n = (vec2(floor(packed / 16.0), mod(packed, 16.0)) - 8.0) / 7.0;
  vec3 normal = normalize(face * sqrt(max(0.15, 1.0 - dot(n, n))) + side * n.x + vec3(0.0, 1.0, 0.0) * n.y);
  return ink(ramp, tone + lightTone(p, normal, beamAmount) + bayer(ditherAt.x >= 0 ? ditherAt : uHasEnd ? ivec2(gl_FragCoord.xy) : at >> lod) * 0.7);
}

vec4 floorAt(vec3 p, float beamAmount, int lod, ivec2 ditherAt) {
  ivec2 at = ivec2(floor(p.xz * 46.0));
  ivec2 cell = ivec2(((at.x % 64) + 64) % 64 + uFloorCell * 64, ((at.y % 64) + 64) % 64);
  vec3 t = texelFetch(uFloor, cell >> lod, lod).rgb * 255.0;
  vec2 d = max(abs(p.xz - vec2(0.0, uTableBox.z)) - uTableBox.xy, 0.0);
  float shade = 1.0 - smoothstep(0.0, 0.75, length(d));
  return ink(int(t.r + 0.5), t.g / 32.0 + lightTone(p, vec3(0.0, 1.0, 0.0), beamAmount) - shade * 3.4 + bayer(ditherAt) * 0.8);
}

void main() {
  ivec2 px = ivec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  bool hole = false;
  bool deep = uDeep && uDepth > bayer(px) + 0.5;
  if (uMode == 0 && !deep) {
    ivec2 at = px + ivec2(floor(uShift + 0.5));
    int fromCenter = at.x - int(uRes.x) / 2;
    int row = at.y - int(uFlat.y);
    int column = fromCenter + int(uFlat.x);
    if (uWallTiles < 0.5) { outColor = country(at, fromCenter, 1.0); return; }
    float width = uWallTiles * 176.0;
    vec3 p = vec3(float(fromCenter) / uWallScale, uWallTopY - float(row) / uWallScale, uBoxMin.z);
    if (row < 0) { outColor = ink(7, 2.4 + lightTone(p, vec3(0.0, -0.4, 0.9), 0.0) + bayer(at) * 0.95); return; }
    if (row < 264) {
      ivec2 wall = ivec2(((column % int(width)) + int(width)) % int(width), row);
      vec4 color = art(uWall, wall, 0, p, vec3(0.0, 0.0, 1.0), vec3(1.0, 0.0, 0.0), 0.0, at, hole);
      outColor = hole ? rain(at, country(at, fromCenter, 1.0)) : color;
      return;
    }
    float down = float(row - 264) + 14.0;
    float depth = 14.0 / down;
    vec3 f = vec3(float(fromCenter) / uWallScale * depth, uBoxMin.y, uBoxMin.z + (1.0 - depth) * 3.6);
    outColor = floorAt(f, 0.0, 0, at);
    return;
  }

  vec3 dir;
  if (uMode == 1) {
    vec2 uv = gl_FragCoord.xy / uRes;
    float a = (uv.x - 0.5) * 6.2831853;
    float e = (uv.y - 0.5) * 3.14159265;
    dir = vec3(cos(a) * cos(e), sin(e), sin(a) * cos(e));
  } else {
    vec2 s = vec2(float(px.x) + 0.5 - uRes.x * 0.5 + uShift.x, uRes.y * 0.5 - float(px.y) - 0.5 - uShift.y) / uFocal;
    float cp = cos(uTurn.y); float sp = sin(uTurn.y);
    vec3 v = vec3(s.x, s.y * cp - sp, -cp - s.y * sp);
    float cy = cos(uTurn.x); float sy = sin(uTurn.x);
    dir = vec3(v.x * cy + v.z * sy, v.y, v.z * cy - v.x * sy);
  }
  vec3 eye = uEye;
  vec3 far = (mix(uBoxMin, uBoxMax, step(0.0, dir)) - eye) / (abs(dir) + 1e-6) * sign(dir);
  float t = min(far.x, min(far.y, far.z));
  vec3 p = eye + dir * t;
  vec4 color;
  if (t == far.y) {
    if (dir.y < 0.0) color = floorAt(p, windowBeam(p), smaller(46.0, t, sqrt(-dir.y)), px);
    else {
      // Ceiling ribs, with a strip light down the middle of the hockey car.
      int rib = int(floor(p.x * 40.0));
      float tone = (((rib % 28) + 28) % 28) < 2 ? 2.4 : 4.2;
      color = ink(7, tone + lightTone(p, vec3(0.0, -1.0, 0.0), 0.0) + bayer(px) * 0.8);
    }
  } else if (t == far.x && uHasEnd) {
    float s = sign(dir.x);
    ivec2 at = ivec2(int(floor(p.z * uEndScale * s)) + 240, int(floor((uWallTopY - p.y) * uEndScale)));
    color = art(uEnd, clamp(at, ivec2(0), ivec2(479, 263)), smaller(uEndScale, t, 1.0), p, vec3(-s, 0.0, 0.0), vec3(0.0, 0.0, s), windowBeam(p) * 0.6, ivec2(-1), hole);
  } else {
    float s = t == far.z ? (dir.z < 0.0 ? 1.0 : -1.0) : 1.0;
    float along = t == far.z ? p.x * s : p.z;
    vec3 face = t == far.z ? vec3(0.0, 0.0, s) : vec3(-sign(dir.x), 0.0, 0.0);
    int width = int(uWallTiles) * 176;
    ivec2 at = ivec2(int(floor(along * uWallScale)) + int(uFlat.x), int(floor((uWallTopY - p.y) * uWallScale)));
    ivec2 wall = ivec2(((at.x % width) + width) % width, clamp(at.y, 0, 263));
    color = art(uWall, wall, smaller(uWallScale, t, abs(dot(dir, face))), p, face, vec3(s, 0.0, 0.0), dir.z > 0.0 ? windowBeam(p) * 0.8 : 0.0, ivec2(-1), hole);
    if (hole) {
      // The country is anchored to the world, so it holds still when the
      // camera turns and streams past on both sides when it looks ahead.
      float reach = uMode == 1 ? 260.0 : uFocal;
      int column = int(floor(atan(dir.x, abs(dir.z)) * reach));
      int row = int(uFlat.z) - 58 - int(uFlat.w) - int(floor(dir.y / length(dir.xz) * reach));
      color = country(ivec2(column, row), column, 1.0);
      color = rain(ivec2(gl_FragCoord.xy), color);
    }
  }
  if (uMode == 1) {
    vec3 linear = pow(color.rgb, vec3(2.2));
    float glow = max(color.r, max(color.g, color.b));
    linear *= hole ? 1.5 + 2.6 * uBeamPower : 0.55 + smoothstep(0.85, 1.0, glow) * 5.0;
    // The lit underside of each shade, so that lacquer and brass reflect it.
    if (dir.y > 0.0)
      for (int i = 0; i < 3; i++) {
        vec3 q = eye + dir * ((uLampAt.y - eye.y) / dir.y);
        float d = length(q.xz - uEnvLamps[i].xy);
        linear += vec3(1.0, 0.82, 0.56) * uEnvLamps[i].w * (1.0 - smoothstep(uEnvLamps[i].z * 0.8, uEnvLamps[i].z, d));
      }
    outColor = vec4(linear, 1.0);
    return;
  }
  outColor = color;
}
`;

const spriteVertex = /* glsl */ `
in vec4 aRect;   // x, y, w, h on screen
in vec4 aCell;   // u, v, w, h in the sheet
in vec4 aAt;     // position for the light, unlit flag
in vec4 aLook;   // flip, fade, lift, swap from * 64 + to
uniform vec2 uRes;
out vec2 vCell;
flat out vec4 vAt;
flat out vec4 vLook;
flat out vec4 vSize;
void main() {
  vec2 corner = position.xy;
  vec2 at = floor(aRect.xy + 0.5) + corner * aRect.zw;
  vCell = aCell.xy + vec2(aLook.x > 0.5 ? 1.0 - corner.x : corner.x, corner.y) * aCell.zw;
  vAt = aAt; vLook = aLook; vSize = aRect;
  gl_Position = vec4(at.x / uRes.x * 2.0 - 1.0, 1.0 - at.y / uRes.y * 2.0, 0.0, 1.0);
}
`;

const spriteFragment = /* glsl */ `
${common}
uniform sampler2D uSheet;
uniform vec2 uRes;
in vec2 vCell;
flat in vec4 vAt;
flat in vec4 vLook;
flat in vec4 vSize;
out vec4 outColor;
void main() {
  ivec2 at = ivec2(floor(vCell));
  vec3 t = texelFetch(uSheet, at, 0).rgb * 255.0;
  int ramp = int(t.r + 0.5);
  ivec2 px = ivec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  if (ramp == 0 || vLook.y <= bayer(px) + 0.5) discard;
  int code = int(vLook.w);
  int bank = code / 4096; code = code % 4096;
  int from = code / 64; int to = code % 64;
  if (from > 0 && ramp == from) ramp = to;
  if (bank > 0) {
    int dye = ramp == 4 ? 0 : ramp == 5 ? 1 : ramp == 6 ? 2 : ramp == 10 ? 3 : -1;
    if (dye >= 0) ramp = 52 + bank * 4 + dye;
  }
  float tone = t.g / 32.0 + vLook.z;
  if (vAt.w > 0.5 || (ramp >= 32 && ramp < 56)) { outColor = ink(ramp, tone); return; }
  float packed = floor(t.b + 0.5);
  vec2 n = (vec2(floor(packed / 16.0), mod(packed, 16.0)) - 8.0) / 7.0;
  if (vLook.x > 0.5) n.x = -n.x;
  float nz = sqrt(max(0.0, 1.0 - dot(n, n)));
  vec3 p = vAt.xyz + vec3((float(px.x) - vSize.x - vSize.z * 0.5) * 0.0078, (vSize.y + vSize.w * 0.5 - float(px.y)) * 0.0078, 0.0);
  // Window light arrives from behind, so it only catches the edges.
  float rim = pow(1.0 - nz, 1.6) * max(0.0, 0.55 + 0.45 * sign(-uBeamDir.x) * n.x + 0.3 * n.y);
  float b = windowBeam(vec3(p.x, max(p.y, 0.2), p.z)) * rim * 2.6;
  tone += lightTone(p, normalize(vec3(n, nz + 0.05)), b);
  outColor = ink(ramp, tone + bayer(px) * 0.16);
}
`;

const maxSprites = 512;
const quad = new Float32BufferAttribute(
  [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0],
  3,
);

export class World {
  readonly palette = new Uint8Array(rampCount * toneCount * 4);
  private paletteTexture = new DataTexture(
    this.palette,
    toneCount,
    rampCount,
    RGBAFormat,
  );
  readonly back: WebGLRenderTarget;
  readonly front: WebGLRenderTarget;
  readonly environment: WebGLRenderTarget;
  width = 480;
  height = 300;

  /** What the lights are doing right now, shared with the table. */
  readonly lampAt = new Vector3(0, 1.3, 0);
  lampPower = 1;
  fill = 0.5;
  flash = 0;
  tunnel = 0;
  rain = 0;
  clock = 0;
  readonly fillColor = new Color();
  readonly scroll = new Vector4();
  readonly orb = new Vector4(120, 60, 0, 7);
  /** Lamp shades as the table sees them: x, z, radius and brightness. */
  readonly shades = [
    new Vector4(0, 0, 0.2, 0),
    new Vector4(0, 0, 0.2, 0),
    new Vector4(0, 0, 0.2, 0),
  ];
  readonly tableBox = new Vector4(1.5, 0.8, 0, 0);
  readonly boxMin = new Vector3(-6, -0.8, -1.9);
  readonly boxMax = new Vector3(6, 1.6, 1.9);
  wallScale = 120;
  wallTopY = 1.55;
  endScale = 110;

  readonly sprites: SpriteDraw[] = [];
  readonly overlays: SpriteDraw[] = [];

  private readonly shared: Record<string, { value: unknown }>;
  private readonly room: ShaderMaterial;
  private readonly roomScene = new Scene();
  private readonly spriteScene = new Scene();
  private readonly spriteMaterial: ShaderMaterial;
  private readonly spriteMesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly attributes: InstancedBufferAttribute[];

  constructor(private readonly renderer: WebGLRenderer) {
    this.paletteTexture.magFilter = this.paletteTexture.minFilter =
      NearestFilter;
    const target = () =>
      new WebGLRenderTarget(4, 4, {
        magFilter: NearestFilter,
        minFilter: NearestFilter,
        depthBuffer: false,
      });
    this.back = target();
    this.front = target();
    this.environment = new WebGLRenderTarget(512, 256, {
      type: HalfFloatType,
      magFilter: LinearFilter,
      minFilter: LinearFilter,
      depthBuffer: false,
    });
    this.shared = {
      uPalette: { value: this.paletteTexture },
      uLampAt: { value: this.lampAt },
      uLampPower: { value: 1 },
      uFill: { value: 0.5 },
      uFlash: { value: 0 },
      uRes: { value: new Vector2(480, 300) },
      ...beam,
    };
    this.room = new ShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: quadVertex,
      fragmentShader: roomFragment,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        ...this.shared,
        uRes: { value: new Vector2() },
        uMode: { value: 0 },
        uDeep: { value: false },
        uDepth: { value: 1 },
        uEye: { value: new Vector3() },
        uTurn: { value: new Vector2() },
        uFocal: { value: 500 },
        uFlat: { value: new Vector4() },
        uShift: { value: new Vector2() },
        uBoxMin: { value: this.boxMin },
        uBoxMax: { value: this.boxMax },
        uWallScale: { value: 120 },
        uWallTopY: { value: 1.5 },
        uEndScale: { value: 110 },
        uWallTiles: { value: 2 },
        uWall: { value: null },
        uEnd: { value: null },
        uHasEnd: { value: false },
        uFloor: { value: null },
        uFloorCell: { value: 0 },
        uCountry: { value: null },
        uScroll: { value: this.scroll },
        uClock: { value: 0 },
        uOrb: { value: this.orb },
        uTunnel: { value: 0 },
        uRain: { value: 0 },
        uEnvLamps: { value: this.shades },
        uTableBox: { value: this.tableBox },
      },
    });
    const triangle = new BufferGeometry();
    triangle.setAttribute(
      "position",
      new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
    );
    const screen = new Mesh(triangle, this.room);
    screen.frustumCulled = false;
    this.roomScene.add(screen);

    this.spriteMaterial = new ShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: spriteVertex,
      fragmentShader: spriteFragment,
      depthTest: false,
      depthWrite: false,
      side: DoubleSide,
      uniforms: { ...this.shared, uSheet: { value: null } },
    });
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute("position", quad);
    this.attributes = ["aRect", "aCell", "aAt", "aLook"].map((name) => {
      const attribute = new InstancedBufferAttribute(
        new Float32Array(maxSprites * 4),
        4,
      );
      attribute.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
      return attribute;
    });
    this.spriteMesh = new Mesh(geometry, this.spriteMaterial);
    this.spriteMesh.frustumCulled = false;
    this.spriteScene.add(this.spriteMesh);
  }

  private uniform(name: string) {
    return this.room.uniforms[name] as { value: unknown };
  }

  resize(width: number, height: number) {
    if (
      width === this.width &&
      height === this.height &&
      this.back.width === width
    )
      return;
    this.width = width;
    this.height = height;
    this.back.setSize(width, height);
    this.front.setSize(width, height);
    (this.shared.uRes as { value: Vector2 }).value.set(width, height);
  }

  /** No walls at all: the country fills the picture. */
  undress(country: Country) {
    this.uniform("uWallTiles").value = 0;
    this.uniform("uCountry").value = country.texture;
    beam.uBeamTrees.value = country.trees;
  }

  dress(art: {
    wall: Sheet;
    end?: Sheet;
    floor: Sheet;
    floorCell: number;
    country: Country;
  }) {
    this.uniform("uWall").value = art.wall.texture;
    this.uniform("uWallTiles").value = art.wall.width / 176;
    this.uniform("uEnd").value = (art.end ?? art.wall).texture;
    this.uniform("uHasEnd").value = !!art.end;
    this.uniform("uFloor").value = art.floor.texture;
    this.uniform("uFloorCell").value = art.floorCell;
    this.uniform("uCountry").value = art.country.texture;
    beam.uBeamTrees.value = art.country.trees;
  }

  setHour(carriage: CarriageName, from: HourName, to: HourName, mix: number) {
    fillPalette(this.palette, carriage, from, to, mix);
    this.paletteTexture.needsUpdate = true;
    const a = hours[from];
    const b = hours[to];
    const blend = (x: number, y: number) => x + (y - x) * mix;
    beam.uBeamColor.value.set(a.sun.color).lerp(new Color(b.sun.color), mix);
    beam.uBeamPower.value = blend(a.sun.strength, b.sun.strength);
    this.fill = blend(a.fill.strength, b.fill.strength);
    this.fillColor.set(a.fill.color).lerp(new Color(b.fill.color), mix);
    this.lampPower = blend(a.lamp, b.lamp);
  }

  private update(view: WorldView) {
    const share = (name: string, value: number) => {
      (this.shared[name] as { value: unknown }).value = value;
    };
    share("uLampPower", this.lampPower);
    share("uFill", this.fill * (1 - this.tunnel * 0.75));
    share("uFlash", this.flash);
    this.uniform("uClock").value = this.clock;
    this.uniform("uTunnel").value = this.tunnel > 0.5 ? 1 : 0;
    this.uniform("uRain").value = this.rain;
    this.uniform("uDeep").value = view.deep;
    this.uniform("uDepth").value = view.depth ?? 1;
    (this.uniform("uEye").value as Vector3).copy(view.eye);
    (this.uniform("uTurn").value as Vector2).set(view.yaw, view.pitch);
    this.uniform("uFocal").value = view.focal;
    (this.uniform("uFlat").value as Vector4).set(
      view.wallCenter,
      view.wallTop,
      view.land,
      view.horizon ?? 0,
    );
    (this.uniform("uShift").value as Vector2).set(view.shiftX, view.shiftY);
    this.uniform("uWallScale").value = this.wallScale;
    this.uniform("uWallTopY").value = this.wallTopY;
    this.uniform("uEndScale").value = this.endScale;
  }

  /** Draws the carriage around the table once, for its reflections. */
  renderEnvironment(view: WorldView) {
    this.update({ ...view, deep: true, eye: new Vector3(0, 0.12, 0) });
    this.uniform("uMode").value = 1;
    const tiles = this.uniform("uWallTiles").value;
    this.uniform("uWallTiles").value = 2;
    (this.uniform("uRes").value as Vector2).set(
      this.environment.width,
      this.environment.height,
    );
    this.renderer.setRenderTarget(this.environment);
    this.renderer.render(this.roomScene, this.camera);
    this.uniform("uMode").value = 0;
    this.uniform("uWallTiles").value = tiles;
  }

  render(view: WorldView) {
    this.update(view);
    (this.uniform("uRes").value as Vector2).set(this.width, this.height);
    this.renderer.setRenderTarget(this.back);
    this.renderer.render(this.roomScene, this.camera);
    this.drawSprites(this.sprites);
    this.renderer.setRenderTarget(this.front);
    this.renderer.setClearColor(0, 0);
    this.renderer.clear(true, false, false);
    this.drawSprites(this.overlays);
  }

  private drawSprites(list: readonly SpriteDraw[]) {
    // Consecutive sprites from one sheet share a draw call.
    let start = 0;
    while (start < list.length) {
      const sheet = (list[start] as SpriteDraw).sheet;
      let end = start;
      while (
        end < list.length &&
        end - start < maxSprites &&
        (list[end] as SpriteDraw).sheet === sheet
      )
        end++;
      const [rect, cell, at, look] = this.attributes as [
        InstancedBufferAttribute,
        InstancedBufferAttribute,
        InstancedBufferAttribute,
        InstancedBufferAttribute,
      ];
      for (let i = start; i < end; i++) {
        const s = list[i] as SpriteDraw;
        const n = i - start;
        const scale = s.scale ?? 1;
        rect.setXYZW(n, s.x, s.y, s.w * scale, s.h * scale);
        cell.setXYZW(n, s.u, s.v, s.w, s.h);
        at.setXYZW(
          n,
          s.at?.x ?? 0,
          s.at?.y ?? 0,
          s.at?.z ?? 0,
          s.unlit || !s.at ? 1 : 0,
        );
        look.setXYZW(
          n,
          s.flip ? 1 : 0,
          s.fade ?? 1.1,
          s.lift ?? 0,
          (s.swap ? s.swap[0] * 64 + s.swap[1] : 0) + (s.bank ?? 0) * 4096,
        );
      }
      for (const attribute of this.attributes) attribute.needsUpdate = true;
      this.spriteMesh.geometry.instanceCount = end - start;
      (this.spriteMaterial.uniforms.uSheet as { value: Texture }).value =
        sheet.texture;
      this.renderer.render(this.spriteScene, this.camera);
      start = end;
    }
  }
}
