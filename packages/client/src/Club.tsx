import { useTexture } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import { EquirectangularReflectionMapping, SRGBColorSpace } from "three";

export function Club({ intensity = 0.52 }: { intensity?: number }) {
  const environment = useTexture("/club/lounge.webp");
  const { scene, invalidate } = useThree();
  useLayoutEffect(() => {
    environment.mapping = EquirectangularReflectionMapping;
    environment.colorSpace = SRGBColorSpace;
    scene.environment = scene.background = environment;
    scene.backgroundIntensity = intensity;
    scene.backgroundBlurriness = 0.082;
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
