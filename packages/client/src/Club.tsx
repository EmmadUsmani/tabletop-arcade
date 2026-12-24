import { RoundedBox } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import {
  CanvasTexture,
  DataTexture,
  EquirectangularReflectionMapping,
  FloatType,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
} from "three";

// A virtual striplight rig. Store radiance above white for sharp lacquer highlights.
function studio() {
  const w = 512,
    h = 256,
    data = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const a = (x / w - 0.5) * Math.PI * 2,
        b = (y / h - 0.5) * Math.PI;
      const u = Math.cos(a) * Math.cos(b),
        v = Math.sin(b),
        z = Math.sin(a) * Math.cos(b);
      let l = 0.012 + Math.max(v, 0) * 0.08;
      if (v > 0.02 && v < 0.39 && Math.cos(a * 18) > 0.4) l += 0.24;
      if (
        v > 0.5 &&
        Math.abs(u / v + 0.55) < 0.43 &&
        Math.abs(z / v - 0.35) < 0.115
      )
        l = 10;
      if (
        v > 0.3 &&
        Math.abs(u / v - 0.85) < 0.095 &&
        Math.abs(z / v + 0.43) < 0.65
      )
        l = 6;
      if (z < -0.55 && v > 0.15 && v < 0.25) l = 2;
      data.set(
        [l * (u > 0 ? 0.83 : 1), l * 0.92, l * (u > 0 ? 1 : 0.78), 1],
        (y * w + x) * 4,
      );
    }
  const t = new DataTexture(data, w, h, RGBAFormat, FloatType);
  t.mapping = EquirectangularReflectionMapping;
  t.needsUpdate = true;
  return t;
}
export function Reflections() {
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    const env = studio();
    scene.environment = env;
    scene.environmentIntensity = 0.65;
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [scene]);
  return null;
}
function grain(wood: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const pixels = ctx.createImageData(512, 512);
  let seed = 19;
  for (let i = 0; i < 512 * 512; i++) {
    const x = i % 512,
      y = Math.floor(i / 512);
    seed = (seed * 16807) % 2147483647;
    const warp =
      y +
      0.8 * Math.sin(x * 0.04 + y * 0.01) +
      4 * Math.sin(0.019 * x + 0.05 * y);
    const n = seed / 2147483647;
    const value = wood
      ? 137 + 16 * Math.sin(warp * 1.3) + 12 * Math.sin(warp * 0.29) + 29 * n
      : 135 + 115 * n + 5 * Math.sin((x + y) * Math.PI * 0.5);
    pixels.data.set([value, value, value, 255], i * 4);
  }
  ctx.putImageData(pixels, 0, 0);
  const map = new CanvasTexture(c);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  map.colorSpace = SRGBColorSpace;
  return map;
}
export function Finish({
  wood = false,
  color,
  repeat = 3,
  attach,
}: {
  wood?: boolean;
  color: string;
  repeat?: number;
  attach?: string;
}) {
  const map = useMemo(() => {
    const texture = grain(wood);
    texture.repeat.set(repeat, repeat);
    return texture;
  }, [wood, repeat]);
  useLayoutEffect(() => () => map.dispose(), [map]);
  return (
    <meshStandardMaterial
      attach={attach}
      map={map}
      color={color}
      roughness={wood ? 0.44 : 0.93}
      bumpMap={map}
      bumpScale={wood ? 0.00012 : 0.00035}
    />
  );
}
export function Contact({
  size,
  opacity = 0.82,
}: {
  size: number;
  opacity?: number;
}) {
  const map = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#000");
    g.addColorStop(0.33, "#000c");
    g.addColorStop(0.6, "#0005");
    g.addColorStop(1, "#0000");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new CanvasTexture(c);
  }, []);
  useLayoutEffect(() => () => map.dispose(), [map]);
  return (
    <mesh rotation-x={-Math.PI / 2}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial
        transparent
        opacity={opacity}
        map={map}
        depthWrite={false}
      />
    </mesh>
  );
}

type Triplet = [number, number, number];
function Block({
  at,
  size,
  color,
  lit = false,
}: {
  at: Triplet;
  size: Triplet;
  color: string;
  lit?: boolean;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      {lit ? (
        <meshBasicMaterial color={color} />
      ) : (
        <meshStandardMaterial color={color} roughness={0.49} />
      )}
    </mesh>
  );
}
function Wall({ cool }: { cool: boolean }) {
  const light = cool ? "#60e2ff" : "#ffab54";
  return (
    <>
      <Block at={[0, 1, -3.25]} size={[7, 4, 0.2]} color="#182221" />
      <Block at={[0, -0.18, -3.1]} size={[6.5, 1.14, 0.14]} color="#412723" />
      {[-0.48, 0.33, 0.4, 1.65].map((y) => (
        <Block
          key={y}
          at={[0, y, -3.01]}
          size={[6.5, 0.026, 0.05]}
          color={y === 0.33 ? light : "#a16b43"}
          lit={y === 0.33}
        />
      ))}
      {[-1.76, 0, 1.76].map((x) => (
        <group key={x} position-x={x} scale-x={0.88}>
          <Block at={[0, 1, -3.1]} size={[1.83, 1.1, 0.05]} color="#091617" />
          {[-0.84, 0, 0.84].map((a) => (
            <Block
              key={a}
              at={[a, 1, -3.05]}
              size={[0.032, 1.1, 0.05]}
              color="#824d2c"
            />
          ))}
          <Block at={[0, 1, -3]} size={[0.06, 0.69, 0.13]} color="#bf8543" />
          <mesh position={[0, 0.64, -2.93]}>
            <sphereGeometry args={[0.085, 20, 12]} />
            <meshBasicMaterial color="#fff2cf" />
          </mesh>
          <Block
            at={[0, -0.34, -2.68]}
            size={[1.92, 0.16, 0.58]}
            color={cool ? "#12212f" : "#381819"}
          />
          <Block
            at={[0, -0.54, -2.68]}
            size={[1.84, 0.29, 0.52]}
            color="#241d1b"
          />
          {[-0.718, -0.239, 0.239, 0.718].map((dx) => (
            <RoundedBox
              key={dx}
              args={[0.476, 0.57, 0.15]}
              radius={0.045}
              smoothness={2}
              position={[dx, -0.055, -2.9]}
              rotation-x={-0.1}
            >
              <meshStandardMaterial
                color={cool ? "#152942" : "#481817"}
                roughness={0.42}
              />
            </RoundedBox>
          ))}
          <Block
            at={[0, 0.172, -2.814]}
            size={[1.89, 0.006, 0.009]}
            color="#bb8250"
          />
          <mesh position={[0, -0.045, -2.23]}>
            <cylinderGeometry args={[0.285, 0.28, 0.04, 32]} />
            <meshStandardMaterial color="#39261e" roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.026, -2.23]} rotation-x={-Math.PI / 2}>
            <torusGeometry args={[0.272, 0.004, 6, 40]} />
            <meshStandardMaterial color="#d29250" metalness={0.55} />
          </mesh>
          <mesh position={[0, 0.028, -2.23]}>
            <cylinderGeometry args={[0.037, 0.041, 0.102, 24]} />
            <meshBasicMaterial color={light} />
          </mesh>
          <mesh position={[0, -0.38, -2.23]}>
            <cylinderGeometry args={[0.035, 0.06, 0.65, 20]} />
            <meshStandardMaterial color="#ab7745" metalness={0.7} />
          </mesh>
          <mesh position={[0, -0.686, -2.23]}>
            <cylinderGeometry args={[0.16, 0.2, 0.04, 24]} />
            <meshStandardMaterial color="#141312" />
          </mesh>
          <group position={[0, -0.703, -2]}>
            <Contact size={1.3} />
          </group>
        </group>
      ))}
    </>
  );
}
function boards(cool: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d");
  if (!g) throw new Error("Canvas unavailable");
  let seed = 117;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  g.fillStyle = "#090909";
  g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 40; i++)
    for (let j = -1; j < 8; j++) {
      const x = (j + (i % 3) / 3) * 160,
        y = i * 25.6;
      g.fillStyle = `hsl(${cool ? 208 : 24} 35% ${15 + rand() * 10}%)`;
      g.fillRect(x + 1, y + 1, 159, 24.6);
      for (let k = 0; k < 38; k++) {
        g.fillStyle = rand() > 0.48 ? "#ffc68c13" : "#01030223";
        g.fillRect(x + rand() * 48, y + rand() * 25, rand() * 106, 0.7);
      }
    }
  const v = g.createRadialGradient(512, 512, 60, 512, 512, 590);
  v.addColorStop(0, "#000c");
  v.addColorStop(0.38, "#0002");
  v.addColorStop(0.8, "#0009");
  v.addColorStop(1, "#000f");
  g.fillStyle = v;
  g.fillRect(0, 0, 1024, 1024);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
export function Lounge({
  center = [0, 0, 0],
  scale = 1,
  cool = false,
}: {
  center?: Triplet;
  scale?: number;
  cool?: boolean;
}) {
  const floor = useMemo(() => boards(cool), [cool]);
  useLayoutEffect(() => () => floor.dispose(), [floor]);
  return (
    <>
      <Reflections />
      <color attach="background" args={["#080f13"]} />
      <group position={center} scale={scale}>
        <mesh position-y={-0.705} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[7, 7]} />
          <meshStandardMaterial map={floor} roughness={0.67} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} rotation-y={(i * Math.PI) / 2}>
            <Wall cool={cool} />
          </group>
        ))}
        {[-1, 1].map((s) => (
          <pointLight
            key={s}
            position={[s * 2.25, 0.52, -1.34]}
            intensity={2.6 * scale * scale}
            distance={3.45 * scale}
            color={cool ? "#139eff" : "#ff872c"}
          />
        ))}
      </group>
    </>
  );
}
