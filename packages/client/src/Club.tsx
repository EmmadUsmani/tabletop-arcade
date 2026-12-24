import { useTexture } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { Suspense, useLayoutEffect } from "react";
import { EquirectangularReflectionMapping, SRGBColorSpace } from "three";

export function Club({ intensity = 0.68 }: { intensity?: number }) {
  return (
    <Suspense fallback={null}>
      <Lighting intensity={intensity} />
    </Suspense>
  );
}
function Lighting({ intensity }: { intensity: number }) {
  const environment = useTexture("/club/lounge.webp");
  const { scene, invalidate } = useThree();
  useLayoutEffect(() => {
    environment.mapping = EquirectangularReflectionMapping;
    environment.colorSpace = SRGBColorSpace;
    scene.environment = scene.background = environment;
    scene.backgroundIntensity = intensity;
    scene.backgroundBlurriness = 0.028;
    scene.environmentIntensity = 0.82;
    scene.backgroundRotation.y = Math.PI;
    scene.environmentRotation.y = Math.PI;
    invalidate();
    return () => {
      scene.environment = scene.background = null;
    };
  }, [environment, scene, invalidate, intensity]);
  return null;
}

// Fine nap, darker between the lights. Deterministic so different seats see the same cloth.
export function weave(ctx: CanvasRenderingContext2D, amount: number) {
  const { width, height } = ctx.canvas;
  const pixels = ctx.getImageData(0, 0, width, height);
  let seed = 41;
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const delta = ((seed >>> 24) / 255 - 0.5) * amount;
    for (let channel = i; channel < i + 3; channel++)
      pixels.data[channel] = (pixels.data[channel] ?? 0) + delta;
  }
  ctx.putImageData(pixels, 0, 0);
}

// Project the two banks of lamps above the playfield into polished resin.
// Use the world reflection vector, so highlights stay put as the ball spins.
export function resinLights(shader: { fragmentShader: string }) {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <opaque_fragment>",
    `
   vec3 reflected = inverseTransformDirection(reflect(-normalize(vViewPosition), normal),viewMatrix);
   vec2 ceiling = reflected.xz/max(0.01,reflected.y);
   vec2 panel = abs(vec2(abs(ceiling.x)-.6,ceiling.y));
   float lamp = (1.-smoothstep(.09,.14,panel.x))*(1.-smoothstep(.48,.58,panel.y));
   float grid = smoothstep(.006,.026,abs(mod(panel.y+.125,.25)-.125));
   outgoingLight += vec3(.97,.93,.8)*lamp*(.23+.68*grid)*step(.01,reflected.y);
   outgoingLight += vec3(.02,.07,.05)*smoothstep(.1,.7,-reflected.y);
   #include <opaque_fragment>
 `,
  );
}
