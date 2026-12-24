import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import {
  CanvasTexture,
  EquirectangularReflectionMapping,
  SRGBColorSpace,
} from "three";

// Studio reflection cards correspond to the blue opening, the paper
// lanterns on either post, and the strip of work lights above the baize.
function reflectionMap() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const pen = c.getContext("2d");
  if (!pen) throw new Error("Reflection canvas unavailable");
  pen.fillStyle = "#14162e";
  pen.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 4; i++) {
    const x = i * 128;
    pen.fillStyle = "#627bc4";
    pen.fillRect(x + 10, 72, 108, 59);
    pen.fillStyle = "#ffa479";
    pen.fillRect(x + 10, 122, 108, 6);
    for (let j = 0; j < 4; j++) {
      pen.fillStyle = "#222039";
      pen.fillRect(x + 10 + 29 * j, 72, 4, 60);
    }
    pen.fillStyle = "#ff8a46";
    pen.fillRect(x, 80, 16, 33);
    pen.fillStyle = "#fff8df";
    pen.fillRect(x + 21, 30, 86, 13);
    pen.fillRect(x + 21, 46, 86, 4);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.mapping = EquirectangularReflectionMapping;
  return t;
}
export function PierLight({ size = 1 }: { size?: number }) {
  const scene = useThree((s) => s.scene);
  const map = useMemo(reflectionMap, []);
  useLayoutEffect(() => {
    scene.environment = map;
    scene.environmentIntensity = 0.85;
    return () => {
      scene.environment = null;
      map.dispose();
    };
  }, [map, scene]);
  return (
    <group scale={size}>
      <pointLight
        position={[-1.18, 0.62, -0.65]}
        color="#ff612a"
        intensity={2.3 * size * size}
      />
      <pointLight
        position={[1.1, 0.52, -0.5]}
        color="#ff7636"
        intensity={1.8 * size * size}
      />
      <pointLight
        position={[0, 1.32, 0.15]}
        color="#fff4ec"
        intensity={3.5 * size * size}
      />
      <directionalLight position={[0, 2, -4]} color="#80b9ff" intensity={1.1} />
    </group>
  );
}

export function fabric(seed = 73) {
  const c = document.createElement("canvas");
  c.width = 1536;
  c.height = 768;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Fabric canvas unavailable");
  const pixels = ctx.createImageData(c.width, c.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const x = (i / 4) % c.width,
      y = Math.floor(i / (4 * c.width));
    const inset = Math.min(x, y, c.width - x - 1, c.height - y - 1);
    const value = (185 + (seed >>> 26)) * (1 - 0.46 * Math.exp(-inset / 13));
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value;
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
