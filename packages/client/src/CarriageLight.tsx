import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import {
  CanvasTexture,
  DataTexture,
  EquirectangularReflectionMapping,
  FloatType,
  RGBAFormat,
  SRGBColorSpace,
} from "three";

// Radiance, in linear space. The bright panes and long ceiling lights are
// reflected by the enamel, the polished rails and every rotating ball.
function cabinRadiance() {
  const width = 512,
    height = 256,
    data = new Float32Array(width * height * 4);
  for (let j = 0; j < height; j++) {
    const elevation = j / height;
    for (let i = 0; i < width; i++) {
      const x = i % 128;
      let color = elevation < 0.5 ? [0.05, 0.09, 0.09] : [0.14, 0.095, 0.18];
      if (
        elevation > 0.51 &&
        elevation < 0.66 &&
        x > 8 &&
        x < 120 &&
        x % 37 > 3
      ) {
        color = i < 256 ? [3.8, 1.55, 0.68] : [1.2, 1.9, 2.5];
        if (elevation < 0.55) color = [0.38, 0.18, 0.28];
      }
      if (elevation > 0.73 && elevation < 0.765 && x > 17 && x < 109)
        color = [17, 13, 8];
      if (elevation > 0.84 && elevation < 0.87 && x < 25) color = [11, 14, 18];
      data.set(color, 4 * (i + j * width));
      data[4 * (i + j * width) + 3] = 1;
    }
  }
  const map = new DataTexture(data, width, height, RGBAFormat, FloatType);
  map.mapping = EquirectangularReflectionMapping;
  map.needsUpdate = true;
  return map;
}
export function CarriageLight() {
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    const map = cabinRadiance();
    scene.environment = map;
    scene.environmentIntensity = 0.42;
    return () => {
      scene.environment = null;
      map.dispose();
    };
  }, [scene]);
  return (
    <directionalLight
      position={[3, 1.8, -4]}
      intensity={1.22}
      color="#ff985b"
    />
  );
}

// Bake the window light and the felt nap once. Mipmaps keep the weave still
// during the low-angle tracking shots.
export function finishCloth(ink: CanvasRenderingContext2D, oval: boolean) {
  const { width, height } = ink.canvas;
  const pixels = ink.getImageData(0, 0, width, height);
  const data = pixels.data;
  let seed = 117;
  for (let j = 0; j < height; j++) {
    const y = j / height;
    for (let i = 0; i < width; i++) {
      const x = i / width;
      const edge = oval
        ? 0.5 - Math.hypot(x - 0.5, y - 0.5)
        : Math.min(x, y, 1 - x, 1 - y);
      const beam = (x + y * 0.29) % 0.34;
      const light =
        Math.min(1, Math.max(0, Math.min(beam - 0.035, 0.29 - beam) * 19)) *
        (1 - y) ** 2;
      const shade =
        (0.77 +
          0.35 * Math.max(0, 1 - 3 * ((x - 0.49) ** 2 + (y - 0.4) ** 2))) *
        (0.67 + 0.33 * Math.min(1, Math.max(0, edge * 22)));
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const grain = 17 * (seed / 4294967296 - 0.5);
      const p = (j * width + i) * 4;
      data[p] = (data[p] ?? 0) * shade + grain + light * 47;
      data[p + 1] = (data[p + 1] ?? 0) * shade + grain + light * 24;
      data[p + 2] = (data[p + 2] ?? 0) * shade + grain + light * 8;
    }
  }
  ink.putImageData(pixels, 0, 0);
}
export function useBilliardCloth(length: number, width: number) {
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 1024;
    const ink = canvas.getContext("2d");
    if (ink) {
      ink.fillStyle = "#147c78";
      ink.fillRect(0, 0, canvas.width, canvas.height);
      finishCloth(ink, false);
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    map.repeat.set(1 / length, 1 / width);
    return map;
  }, [length, width]);
}
function shadowMap() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ink = canvas.getContext("2d");
  if (ink) {
    const fill = ink.createRadialGradient(48, 48, 0, 48, 48, 48);
    fill.addColorStop(0, "#09091bef");
    fill.addColorStop(0.45, "#09091b9e");
    fill.addColorStop(0.74, "#09091b39");
    fill.addColorStop(1, "#09091b00");
    ink.fillStyle = fill;
    ink.fillRect(0, 0, 96, 96);
  }
  return new CanvasTexture(canvas);
}
let shadow: CanvasTexture | undefined;
export function Contact({
  radius,
  y = 0.0015,
}: {
  radius: number;
  y?: number;
}) {
  shadow ??= shadowMap();
  return (
    <mesh
      position={[-radius * 0.14, y, radius * 0.18]}
      rotation={[-Math.PI / 2, 0, 0.35]}
    >
      <planeGeometry args={[radius * 3.7, radius * 3.2]} />
      <meshBasicMaterial map={shadow} transparent depthWrite={false} />
    </mesh>
  );
}
