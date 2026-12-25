import {
  type Material,
  MeshPhysicalMaterial,
  type MeshPhysicalMaterialParameters,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
  NoColorSpace,
  RepeatWrapping,
  ShaderChunk,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
} from "three";
import { beam, beamPars } from "../world/beam";

// Wider, smoother shadow filtering: the lamps are big and close to the table.
const taps = 14;
const oldSum = /shadow = \(\s*(?:texture\([^;]+?\)\s*\+?\s*)+\) \* 0\.2;/;
ShaderChunk.shadowmap_pars_fragment =
  ShaderChunk.shadowmap_pars_fragment.replace(
    oldSum,
    `shadow = 0.0;
  for (int tap = 0; tap < ${taps}; tap++)
    shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( tap, ${taps}, phi ) * radius, shadowCoord.z ) );
  shadow /= float(${taps});`,
  );

const loader = new TextureLoader();
const textures = new Map<string, Texture>();
/** Photographed surfaces. See docs/credits.md. */
export function surface(name: string, data = false) {
  let texture = textures.get(name);
  if (!texture) {
    texture = loader.load(`/tex/${name}.webp`);
    texture.colorSpace = data ? NoColorSpace : SRGBColorSpace;
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.anisotropy = 8;
    textures.set(name, texture);
  }
  return texture;
}
export function tiled(
  name: string,
  x: number,
  y: number,
  data = false,
  turn = 0,
) {
  const key = `${name}:${x}:${y}:${turn}`;
  let texture = textures.get(key);
  if (!texture) {
    const base = loader.load(`/tex/${name}.webp`);
    base.colorSpace = data ? NoColorSpace : SRGBColorSpace;
    base.wrapS = base.wrapT = RepeatWrapping;
    base.anisotropy = 8;
    base.repeat.set(x, y);
    base.rotation = turn;
    textures.set(key, base);
    texture = base;
  }
  return texture;
}

/** Makes a material receive the light that falls through the carriage windows. */
export function underWindows<T extends Material>(
  material: T,
  more?: (shader: {
    fragmentShader: string;
    vertexShader: string;
    uniforms: Record<string, { value: unknown }>;
  }) => void,
  key = "",
): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, beam);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${beamPars}`)
      .replace(
        "#include <lights_fragment_begin>",
        ShaderChunk.lights_fragment_begin.replace(
          "getDirectionalLightInfo( directionalLight, directLight );",
          `getDirectionalLightInfo( directionalLight, directLight );
          directLight.color *= windowBeam( cameraPosition - vViewPosition * mat3( viewMatrix ) );`,
        ),
      );
    more?.(shader);
  };
  material.customProgramCacheKey = () => `windows:${key}`;
  return material;
}

export const lacquer = (parameters: MeshPhysicalMaterialParameters) =>
  underWindows(new MeshPhysicalMaterial(parameters));
export const matte = (parameters: MeshStandardMaterialParameters) =>
  underWindows(new MeshStandardMaterial(parameters));
