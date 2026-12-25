import {
  BufferGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  GLSL3,
  HalfFloatType,
  LinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  NearestFilter,
  NoToneMapping,
  type Object3D,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SpotLight,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { beam } from "../world/beam";
import { World, type WorldView } from "../world/World";

const vertexShader = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const glowFragment = /* glsl */ `
precision highp float;
uniform sampler2D uBack;
uniform sampler2D uTable;
uniform vec2 uSize;
out vec4 outColor;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 world = pow(texture(uBack, uv).rgb, vec3(2.2));
  vec4 table = texture(uTable, uv);
  float bright = max(world.r, max(world.g, world.b));
  vec3 glow = world * smoothstep(0.55, 1.0, bright) * 0.9 * (1.0 - table.a);
  vec3 hot = min(table.rgb, vec3(12.0));
  glow += max(vec3(0.0), hot - 1.1) * 0.35;
  outColor = vec4(glow, table.a);
}`;

const blurFragment = /* glsl */ `
precision highp float;
uniform sampler2D uFrom;
uniform vec2 uStep;
uniform vec2 uSize;
out vec4 outColor;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec4 sum = texture(uFrom, uv) * 0.227;
  sum += (texture(uFrom, uv + uStep * 1.385) + texture(uFrom, uv - uStep * 1.385)) * 0.316;
  sum += (texture(uFrom, uv + uStep * 3.231) + texture(uFrom, uv - uStep * 3.231)) * 0.0702;
  outColor = sum;
}`;

const finalFragment = /* glsl */ `
precision highp float;
uniform sampler2D uBack;
uniform sampler2D uFront;
uniform sampler2D uTable;
uniform sampler2D uNearGlow;
uniform sampler2D uFarGlow;
uniform vec2 uSize;
uniform float uPixel;
uniform float uExposure;
uniform float uWipe;
uniform float uDim;
out vec4 outColor;
vec3 film(vec3 x) {
  // Narkowicz's fit of the ACES curve.
  x *= 0.62 * uExposure;
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
vec3 display(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float bayer(ivec2 p) {
  int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
  return (float(m[(p.y & 3) * 4 + (p.x & 3)]) + 0.5) / 16.0;
}
void main() {
  ivec2 art = ivec2(gl_FragCoord.xy / uPixel);
  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 world = texelFetch(uBack, art, 0).rgb;
  // Each pixel keeps its square, but bleeds a little into its neighbours the
  // way a phosphor or a slide projector does. That is all the fuzz there is.
  vec2 inside = fract(gl_FragCoord.xy / uPixel) - 0.5;
  vec2 lean = sign(inside);
  vec3 sideways = texelFetch(uBack, art + ivec2(int(lean.x), 0), 0).rgb;
  vec3 updown = texelFetch(uBack, art + ivec2(0, int(lean.y)), 0).rgb;
  vec2 edge = smoothstep(0.24, 0.5, abs(inside)) * 0.34;
  world = mix(mix(world, sideways, edge.x), updown, edge.y);
  vec4 near = texture(uNearGlow, uv);
  vec4 far = texture(uFarGlow, uv);
  // The table sits in the carriage: the art darkens where the two meet.
  world *= 1.0 - 0.42 * smoothstep(0.02, 0.7, far.a) * (0.45 + 0.55 * near.a);
  vec4 table = texture(uTable, uv);
  vec3 real = table.a > 0.001 ? film(table.rgb / table.a) : vec3(0.0);
  real = display(max(vec3(0.0), mix(vec3(dot(real, vec3(0.2126, 0.7152, 0.0722))), real, 1.14)));
  vec3 color = mix(world, real, table.a);
  vec3 glow = near.rgb * 0.5 + far.rgb * 0.62;
  color = 1.0 - (1.0 - color) * (1.0 - clamp(display(glow * 0.55) * 0.55, 0.0, 1.0));
  vec4 front = texelFetch(uFront, art, 0);
  color = mix(color, front.rgb, front.a);
  vec2 v = (uv - 0.5) * vec2(1.0, 0.86);
  color *= 1.0 - smoothstep(0.32, 0.82, length(v)) * 0.42;
  color *= 1.0 - uDim * 0.55;
  if (uWipe > 0.0 && bayer(art) < uWipe * 1.05) color = vec3(0.055, 0.035, 0.08);
  outColor = vec4(color, 1.0);
}`;

export type LampRig = {
  at: Vector3;
  color: string;
  intensity: number;
  angle: number;
  penumbra: number;
  softness: number;
  lean?: number;
  /** Radius and brightness of the shade in reflections. */
  shade?: number;
  gleam?: number;
};

/** The table camera, plus how the pixel world should be framed behind it. */
export type Shot = {
  position: Vector3;
  target: Vector3;
  fov: number;
};

export class Stage {
  readonly renderer: WebGLRenderer;
  readonly world: World;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(32, 1.6, 0.05, 40);
  /** Always three, so that no scene change recompiles a material. */
  readonly lamps = [0, 1, 2].map(
    () => new SpotLight("#ffd39a", 0, 6, 0.8, 0.7, 2),
  ) as [SpotLight, SpotLight, SpotLight];
  readonly sun = new DirectionalLight("#ffb45e", 2);
  readonly table: WebGLRenderTarget;
  /** Device pixels per art pixel. */
  pixel = 3;
  width = 1;
  height = 1;
  ratio = 1;
  exposure = 1;
  wipe = 0;
  dim = 0;
  /** Render scale of the real half. Drops if the machine can't keep up. */
  quality = 1;
  view: WorldView = {
    deep: false,
    eye: new Vector3(0, 1.2, 3),
    yaw: 0,
    pitch: 0,
    focal: 560,
    wallCenter: 88,
    wallTop: -30,
    land: 140,
    shiftX: 0,
    shiftY: 0,
  };
  private readonly pmrem: PMREMGenerator;
  private environment?: WebGLRenderTarget;
  private environmentAge = 99;
  private readonly glow: [WebGLRenderTarget, WebGLRenderTarget];
  private readonly haze: [WebGLRenderTarget, WebGLRenderTarget];
  private readonly passes: Record<"glow" | "blur" | "final", ShaderMaterial>;
  private readonly screen: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.autoClear = false;
    this.world = new World(this.renderer);
    this.pmrem = new PMREMGenerator(this.renderer);

    for (const [index, lamp] of this.lamps.entries()) {
      lamp.castShadow = true;
      lamp.shadow.mapSize.setScalar(index === 0 ? 2048 : 1024);
      lamp.shadow.camera.near = 0.3;
      lamp.shadow.camera.far = 4;
      lamp.shadow.bias = -0.0004;
      lamp.shadow.normalBias = 0.004;
      lamp.shadow.autoUpdate = false;
      this.scene.add(lamp, lamp.target);
    }
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 1024);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.004;
    this.sun.shadow.radius = 4;
    const reach = this.sun.shadow.camera;
    reach.left = -2;
    reach.right = 2;
    reach.top = 1.4;
    reach.bottom = -1.4;
    reach.near = 0.5;
    reach.far = 9;
    this.scene.add(this.sun, this.sun.target);

    this.table = new WebGLRenderTarget(4, 4, {
      type: HalfFloatType,
      samples: 4,
    });
    const small = () =>
      new WebGLRenderTarget(4, 4, {
        type: HalfFloatType,
        depthBuffer: false,
        minFilter: LinearFilter,
        magFilter: LinearFilter,
      });
    this.glow = [small(), small()];
    this.haze = [small(), small()];
    const pass = (fragmentShader: string, uniforms: Record<string, unknown>) =>
      new ShaderMaterial({
        glslVersion: GLSL3,
        vertexShader,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
        uniforms: Object.fromEntries(
          Object.entries(uniforms).map(([name, value]) => [name, { value }]),
        ),
      });
    this.passes = {
      glow: pass(glowFragment, {
        uBack: this.world.back.texture,
        uTable: this.table.texture,
        uSize: new Vector2(),
      }),
      blur: pass(blurFragment, {
        uFrom: null,
        uStep: new Vector2(),
        uSize: new Vector2(),
      }),
      final: pass(finalFragment, {
        uBack: this.world.back.texture,
        uFront: this.world.front.texture,
        uTable: this.table.texture,
        uNearGlow: this.glow[0].texture,
        uFarGlow: this.haze[0].texture,
        uSize: new Vector2(),
        uPixel: 3,
        uExposure: 1,
        uWipe: 0,
        uDim: 0,
      }),
    };
    const triangle = new BufferGeometry();
    triangle.setAttribute(
      "position",
      new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
    );
    this.screen = new Mesh(triangle, this.passes.final);
    this.screen.frustumCulled = false;
    this.world.back.texture.magFilter = NearestFilter;
  }

  resize(cssWidth: number, cssHeight: number, ratio: number) {
    this.ratio = ratio;
    this.width = Math.max(1, Math.round(cssWidth * ratio));
    this.height = Math.max(1, Math.round(cssHeight * ratio));
    this.pixel = Math.max(
      1,
      Math.min(Math.round(this.height / 300), Math.floor(this.width / 400)),
    );
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(this.width, this.height, false);
    const artWidth = Math.ceil(this.width / this.pixel);
    const artHeight = Math.ceil(this.height / this.pixel);
    this.world.resize(artWidth, artHeight);
    this.sizeTable();
    for (const target of this.glow) target.setSize(artWidth, artHeight);
    for (const target of this.haze)
      target.setSize(Math.ceil(artWidth / 4), Math.ceil(artHeight / 4));
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
  }

  private sizeTable() {
    // Past about 1.6 device pixels per CSS pixel the multisampling already
    // hides the difference, and the fill cost doesn't.
    const scale = Math.min(1, 1.6 / this.ratio) * this.quality;
    this.table.setSize(
      Math.round(this.width * scale),
      Math.round(this.height * scale),
    );
  }

  setQuality(quality: number) {
    if (quality === this.quality) return;
    this.quality = quality;
    this.sizeTable();
  }

  /** Hangs up to three lamps. The first also lights the pixel carriage. */
  setLamps(rigs: LampRig[], live = true) {
    for (const [index, lamp] of this.lamps.entries()) {
      const rig = rigs[index];
      lamp.intensity = rig?.intensity ?? 0;
      lamp.shadow.autoUpdate = !!rig && live;
      this.world.shades[index]?.set(
        rig?.at.x ?? 0,
        rig?.at.z ?? 0,
        rig?.shade ?? 0.2,
        rig ? (rig.gleam ?? 11) : 0,
      );
      if (!rig) continue;
      lamp.position.copy(rig.at);
      lamp.target.position.set(rig.at.x + (rig.lean ?? 0), 0, rig.at.z);
      lamp.color.set(rig.color);
      lamp.angle = rig.angle;
      lamp.penumbra = rig.penumbra;
      lamp.shadow.radius = index === 0 ? rig.softness : rig.softness / 2;
    }
    if (rigs[0]) this.world.lampAt.copy(rigs[0].at);
  }

  refreshShadows() {
    for (const lamp of this.lamps) lamp.shadow.needsUpdate = true;
  }

  /** Points the real sun wherever the window light is coming from. */
  private aimSun(strength: number) {
    const dir = beam.uBeamDir.value;
    this.sun.target.position.set(0, 0, 0);
    this.sun.position.copy(dir).normalize().multiplyScalar(-5);
    this.sun.color.copy(beam.uBeamColor.value);
    this.sun.intensity = beam.uBeamPower.value * strength;
  }

  private draw(material: ShaderMaterial, target: WebGLRenderTarget | null) {
    this.screen.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.screen as unknown as Object3D & Scene, this.flat);
  }

  sunStrength = 3;
  environmentStrength = 1;

  render(seconds: number) {
    const { renderer, world } = this;
    this.aimSun(this.sunStrength);

    // Reflections of the pixel carriage, refreshed about fifteen times a second.
    this.environmentAge += seconds;
    if (this.environmentAge > 1 / 15) {
      this.environmentAge = 0;
      world.renderEnvironment(this.view);
      this.environment = this.pmrem.fromEquirectangular(
        world.environment.texture,
        // The typings ask for a cube target, but this takes its own output back.
        this.environment as never,
      );
      this.scene.environment = this.environment.texture;
    }
    this.scene.environmentIntensity = this.environmentStrength;

    world.render(this.view);

    renderer.setRenderTarget(this.table);
    renderer.setClearColor(new Color(0, 0, 0), 0);
    renderer.clear(true, true, false);
    renderer.render(this.scene, this.camera);

    const set = (material: ShaderMaterial, name: string, value: unknown) => {
      (material.uniforms[name] as { value: unknown }).value = value;
    };
    const { glow, blur, final } = this.passes;
    const blurInto = (
      from: WebGLRenderTarget,
      pair: [WebGLRenderTarget, WebGLRenderTarget],
      spread: number,
    ) => {
      const [out, other] = pair;
      (blur.uniforms.uSize as { value: Vector2 }).value.set(
        out.width,
        out.height,
      );
      set(blur, "uFrom", from.texture);
      (blur.uniforms.uStep as { value: Vector2 }).value.set(
        spread / out.width,
        0,
      );
      this.draw(blur, other);
      set(blur, "uFrom", other.texture);
      (blur.uniforms.uStep as { value: Vector2 }).value.set(
        0,
        spread / out.height,
      );
      this.draw(blur, out);
    };
    (glow.uniforms.uSize as { value: Vector2 }).value.set(
      this.glow[0].width,
      this.glow[0].height,
    );
    this.draw(glow, this.glow[0]);
    blurInto(this.glow[0], this.glow, 1);
    blurInto(this.glow[0], this.haze, 1);
    blurInto(this.haze[0], this.haze, 1.6);

    (final.uniforms.uSize as { value: Vector2 }).value.set(
      this.width,
      this.height,
    );
    set(final, "uPixel", this.pixel);
    set(final, "uExposure", this.exposure);
    set(final, "uWipe", this.wipe);
    set(final, "uDim", this.dim);
    this.draw(final, null);
  }

  /** Art-pixel position of a point on the table, measured from the top left. */
  project(point: Vector3, out = new Vector3()) {
    out.copy(point).project(this.camera);
    out.x = ((out.x + 1) / 2) * this.world.width;
    out.y = ((1 - out.y) / 2) * this.world.height;
    return out;
  }

  dispose() {
    this.renderer.dispose();
  }
}
