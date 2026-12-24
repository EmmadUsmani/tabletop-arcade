import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import * as T from "three";

// Analytic radiance of the shoji screens, overhead soft boxes and lanterns.
// Linear HDR values keep the glints bright even on black resin.
function windows() {
  const w = 512,
    h = 256,
    pixels = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const angle = (x / w) * Math.PI * 2,
        alt = y / h - 0.5;
      const panel = Math.abs(Math.cos(angle * 2));
      const lamp = alt > 0.14 && alt < 0.24 && panel < 0.54;
      const window = alt > 0 && alt < 0.115 && x % 22 < 19 && y % 11 < 10;
      const hot = alt > 0.04 && alt < 0.127 && panel > 0.98;
      const v = lamp ? 11 : hot ? 14 : window ? 1.7 : alt > 0 ? 0.09 : 0.035;
      pixels.set(
        [
          v,
          v * (hot ? 0.24 : window ? 0.49 : 1),
          v * (hot ? 0.06 : window ? 0.22 : 1.05),
          1,
        ],
        i,
      );
    }
  const tex = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.FloatType);
  tex.mapping = T.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}
export function Light() {
  const { scene } = useThree();
  const map = useMemo(windows, []);
  useLayoutEffect(() => {
    scene.environment = map;
    scene.environmentIntensity = 0.62;
    return () => {
      scene.environment = null;
      map.dispose();
    };
  }, [map, scene]);
  return (
    <>
      <hemisphereLight args={["#fff6ee", "#795176", 0.56]} />
      <directionalLight position={[1, 2, -4]} color="#ff9753" intensity={2.1} />
      <directionalLight
        position={[-4, 3, 1]}
        color="#a0d7ff"
        intensity={0.68}
      />
    </>
  );
}

export function grain(ink: CanvasRenderingContext2D, amount: number) {
  const image = ink.getImageData(0, 0, ink.canvas.width, ink.canvas.height);
  let state = 341;
  for (let i = 0; i < image.data.length; i += 4) {
    state = (state * 16807) % 2147483647;
    const n = (state / 2147483647 - 0.5) * amount;
    for (let j = 0; j < 3; j++)
      image.data[i + j] = (image.data[i + j] ?? 0) + n;
  }
  ink.putImageData(image, 0, 0);
}

export function contact() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "#150a1bff");
  gradient.addColorStop(0.38, "#180b20ab");
  gradient.addColorStop(1, "#15081e00");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
export function Shade({ w, d, y }: { w: number; d: number; y: number }) {
  const map = useMemo(contact, []);
  useLayoutEffect(() => () => map.dispose(), [map]);
  return (
    <mesh position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} />
    </mesh>
  );
}
