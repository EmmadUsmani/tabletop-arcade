import { useEffect, useMemo } from "react";
import {
  CanvasTexture,
  EquirectangularReflectionMapping,
  SRGBColorSpace,
} from "three";

// The softboxes are deliberately much brighter than their surroundings.
// Three prefilters the map once per canvas, including for the resin balls.
export function Studio() {
  const map = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext("2d");
    if (!ctx) return new CanvasTexture(c);
    ctx.fillStyle = "#181317";
    ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? "#fff6cf" : "#dcffff";
      ctx.fillRect(i * 128 + 8, 105 + (i % 3) * 30, 103, 20);
      ctx.fillRect(i * 128 + 8, 130 + (i % 3) * 30, 103, 3);
      ctx.fillStyle = i % 2 ? "#ed935a" : "#61bac5";
      ctx.fillRect(i * 128 + 2, 208, 8, 83);
    }
    const t = new CanvasTexture(c);
    t.mapping = EquirectangularReflectionMapping;
    t.colorSpace = SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  return <primitive attach="environment" object={map} />;
}
export function Contact({ radius }: { radius: number }) {
  const map = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    if (!g) return new CanvasTexture(c);
    const shadow = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    shadow.addColorStop(0, "#000");
    shadow.addColorStop(0.45, "#000a");
    shadow.addColorStop(1, "#0000");
    g.fillStyle = shadow;
    g.fillRect(0, 0, 128, 128);
    return new CanvasTexture(c);
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[radius * 3, radius * 3]} />
      <meshBasicMaterial transparent depthWrite={false} map={map} />
    </mesh>
  );
}
export function wool(ctx: CanvasRenderingContext2D) {
  const { width, height } = ctx.canvas;
  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  for (let n = 0; n < data.length; n += 4) {
    const lint = 0.83 + Math.random() * 0.34;
    for (let k = 0; k < 3; k++) data[n + k] = (data[n + k] ?? 0) * lint;
  }
  ctx.putImageData(image, 0, 0);
}
