import { useLoader, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import {
  BackSide,
  CanvasTexture,
  EquirectangularReflectionMapping,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
} from "three";

function canvasMap(
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) paint(ctx);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

export function grain(ctx: CanvasRenderingContext2D, strength: number) {
  const image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  let seed = 765;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const light = (seed / 2147483647 - 0.5) * strength;
    for (let k = i; k < i + 3; k++)
      image.data[k] = (image.data[k] ?? 0) + light;
  }
  ctx.putImageData(image, 0, 0);
}

export function useBaize() {
  return useMemo(() => {
    const map = canvasMap(2048, 1024, (ctx) => {
      const light = ctx.createRadialGradient(1024, 512, 60, 1024, 512, 1160);
      light.addColorStop(0, "#30847d");
      light.addColorStop(0.67, "#18625e");
      light.addColorStop(1, "#073636");
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, 2048, 1024);
      for (let i = 1; i <= 46; i++) {
        ctx.strokeStyle = "#01161a09";
        ctx.lineWidth = i;
        ctx.strokeRect(0, 0, 2048, 1024);
      }
      grain(ctx, 26);
    });
    map.repeat.set(1 / 2.54, 1 / 1.27);
    return map;
  }, []);
}

export function useTimber() {
  const texture = useLoader(TextureLoader, "/lounge/teak.webp");
  return useMemo(() => {
    const wood = texture.clone();
    wood.colorSpace = SRGBColorSpace;
    wood.wrapS = wood.wrapT = RepeatWrapping;
    wood.repeat.set(0.34, 0.34);
    wood.anisotropy = 8;
    return wood;
  }, [texture]);
}

function Stool({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      {[
        [0.19, 0.025, 0.02],
        [0.045, 0.45, 0.25],
        [0.185, 0.05, 0.475],
        [0.21, 0.1, 0.54],
      ].map(([r, h, y], i) => (
        <mesh key={y} position={[0, y ?? 0, 0]}>
          <cylinderGeometry args={[r, r, h, 40]} />
          <meshStandardMaterial
            color={i === 3 ? "#7d291b" : "#e4ae65"}
            roughness={i === 3 ? 0.45 : 0.21}
            metalness={i === 3 ? 0.06 : 0.88}
          />
        </mesh>
      ))}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.18, 0]}>
        <torusGeometry args={[0.157, 0.012, 8, 40]} />
        <meshStandardMaterial
          color="#e8bd76"
          metalness={0.9}
          roughness={0.21}
        />
      </mesh>
      <mesh position={[0, 0.587, 0]} scale={[1, 0.22, 1]}>
        <sphereGeometry args={[0.207, 32, 14]} />
        <meshStandardMaterial color="#892d1e" roughness={0.42} />
      </mesh>
    </group>
  );
}

export function Lounge({
  scale = 1,
  x = 0,
  z = 0,
  floor = -0.73,
  sideways = false,
}: {
  scale?: number;
  x?: number;
  z?: number;
  floor?: number;
  sideways?: boolean;
}) {
  const wall = useLoader(TextureLoader, "/lounge/windows.webp");
  const wood = useTimber();
  wood.repeat.set(3, 3);
  const [windows, environment, shade] = useMemo(() => {
    const wrap = wall.clone();
    wrap.wrapS = RepeatWrapping;
    wrap.repeat.set(4, 1);
    wrap.colorSpace = SRGBColorSpace;
    wrap.anisotropy = 4;
    const env = canvasMap(1024, 512, (ctx) => {
      ctx.fillStyle = "#191119";
      ctx.fillRect(0, 0, 1024, 512);
      for (let i = 0; i < 2; i++)
        ctx.drawImage(wall.image, i * 512, 175, 512, 148);
      ctx.fillStyle = "#fff3d2";
      for (let i = 0; i < 10; i++) ctx.fillRect(i * 102 + 8, 90, 70, 27);
    });
    env.mapping = EquirectangularReflectionMapping;
    const ao = canvasMap(256, 256, (ctx) => {
      const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
      g.addColorStop(0, "#010204fa");
      g.addColorStop(0.6, "#040204db");
      g.addColorStop(1, "#00000000");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
    });
    return [wrap, env, ao];
  }, [wall]);
  const scene = useThree((state) => state.scene);
  useLayoutEffect(() => {
    scene.environment = environment;
    scene.environmentIntensity = 0.55;
    return () => {
      scene.environment = null;
    };
  }, [scene, environment]);
  return (
    <group
      position={[x, floor, z]}
      scale={scale}
      rotation-y={sideways ? Math.PI / 2 : 0}
    >
      <mesh position={[0, 1.32, 0]} rotation-y={0.28} scale={[-1, 1, 1]}>
        <cylinderGeometry args={[4.8, 4.8, 2.65, 96, 1, true]} />
        <meshBasicMaterial side={BackSide} map={windows} color="#e7d6c9" />
      </mesh>
      <mesh position={[0, 4.1, 0]}>
        <cylinderGeometry args={[4.8, 4.8, 3, 96, 1, true]} />
        <meshBasicMaterial side={BackSide} color="#210e07" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[12, 12]} />
        <meshBasicMaterial map={wood} color="#f4cdb1" />
      </mesh>
      <mesh position={[0, 0.002, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[3.2, 5.2]} />
        <meshBasicMaterial map={shade} transparent depthWrite={false} />
      </mesh>
      {[-1, 1].flatMap((side) =>
        [-1.25, 0.05, 1.35].map((depth) => (
          <group
            key={`${side}-${depth}`}
            position={[side * 1.98, 0.005, depth]}
          >
            <Stool x={0} z={0} />
            <mesh rotation-x={-Math.PI / 2}>
              <planeGeometry args={[0.95, 0.95]} />
              <meshBasicMaterial map={shade} transparent depthWrite={false} />
            </mesh>
          </group>
        )),
      )}
    </group>
  );
}
