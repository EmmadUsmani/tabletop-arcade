import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import {
  type Camera,
  CanvasTexture,
  EquirectangularReflectionMapping,
  type Object3D,
  Plane,
  type PointLight,
  Raycaster,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from "three";
import { splash } from "./Lake";

export function spark(object: Object3D, camera: Camera, amount: number) {
  const point = object.getWorldPosition(new Vector3()).project(camera);
  splash((1 + point.x) / 2, (1 - point.y) / 2, amount);
}

function map(
  w: number,
  h: number,
  paint: (g: CanvasRenderingContext2D) => void,
) {
  const sheet = document.createElement("canvas");
  sheet.width = w;
  sheet.height = h;
  const g = sheet.getContext("2d");
  if (!g) throw new Error("Unable to create surface texture");
  paint(g);
  const texture = new CanvasTexture(sheet);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function grain(g: CanvasRenderingContext2D) {
  const pixels = g.getImageData(0, 0, g.canvas.width, g.canvas.height);
  let seed = 31;
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const n = (seed / 2147483647) * 30 - 15;
    for (let j = 0; j < 3; j++)
      pixels.data[i + j] = (pixels.data[i + j] ?? 0) + n;
  }
  g.putImageData(pixels, 0, 0);
}

export function Cloth() {
  const fabric = useMemo(() => {
    const tex = map(1024, 512, (g) => {
      const dye = g.createRadialGradient(507, 230, 30, 510, 256, 550);
      dye.addColorStop(0, "#34988c");
      dye.addColorStop(1, "#134957");
      g.fillStyle = dye;
      g.fillRect(0, 0, 1024, 512);
      for (let i = 0; i < 22; i++) {
        g.strokeStyle = "#120b2520";
        g.strokeRect(i, i, 1024 - 2 * i, 512 - 2 * i);
      }
      grain(g);
    });
    tex.repeat.set(1 / 2.54, 1 / 1.27);
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.anisotropy = 8;
    return tex;
  }, []);
  useLayoutEffect(() => () => fabric.dispose(), [fabric]);
  return <meshStandardMaterial map={fabric} roughness={0.89} />;
}

const shade = () =>
  map(128, 128, (g) => {
    const gradient = g.createRadialGradient(64, 64, 1, 64, 64, 64);
    gradient.addColorStop(0, "#0e0725ed");
    gradient.addColorStop(0.51, "#0e07259c");
    gradient.addColorStop(1, "#0e072500");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 128, 128);
  });
export function Shadow({ radius }: { radius: number }) {
  const texture = useMemo(shade, []);
  useLayoutEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[-radius * 0.17, 0.0015, -radius * 0.1]}
    >
      <planeGeometry args={[radius * 2.92, radius * 2.8]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  );
}

export function Reflections({ scale = 1 }: { scale?: number }) {
  const scene = useThree((s) => s.scene);
  const flash = useRef<PointLight>(null),
    time = useRef(0);
  const { camera, gl, invalidate } = useThree();
  useLayoutEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    function hit(event: Event) {
      if (!flash.current) return;
      const { x, y, strength } = (event as CustomEvent).detail;
      const rect = gl.domElement.getBoundingClientRect();
      const ray = new Raycaster();
      ray.setFromCamera(
        new Vector2(
          x * 2 - 1,
          1 - (2 * (y * innerHeight - rect.top)) / rect.height,
        ),
        camera,
      );
      const location = ray.ray.intersectPlane(
        new Plane(new Vector3(0, 1, 0), 0),
        new Vector3(),
      );
      if (!location) return;
      flash.current.position.copy(location);
      flash.current.position.y = 0.22 * scale;
      flash.current.intensity = 0.21 * scale ** 2 * strength;
      time.current = performance.now();
      invalidate();
    }
    window.addEventListener("splash", hit);
    return () => window.removeEventListener("splash", hit);
  }, [scale, gl, camera, invalidate]);
  useFrame((_, dt) => {
    if (!flash.current || flash.current.intensity === 0) return;
    flash.current.intensity =
      performance.now() - time.current > 390
        ? 0
        : flash.current.intensity * Math.exp(-dt * 10);
    invalidate();
  });
  const light = useMemo(
    () =>
      map(512, 256, (g) => {
        const wash = g.createLinearGradient(0, 0, 0, 256);
        for (const [i, color] of [
          "#342242",
          "#835890",
          "#ff9655",
          "#302236",
          "#172542",
        ].entries())
          wash.addColorStop(i / 4, color);
        g.fillStyle = wash;
        g.fillRect(0, 0, 512, 256);
        for (let i = 0; i < 16; i++) {
          g.fillStyle = "#381d34";
          g.fillRect(i * 32, 108, 26, 52);
          g.fillStyle = "#ffbe63";
          g.fillRect(i * 32 + 8, 110, 10, 14);
          g.fillStyle = "#fff7cd";
          g.fillRect(i * 32 + 10, 111, 5, 11);
        }
        g.fillStyle = "#fff6dc";
        for (let i = 0; i < 4; i++) {
          g.fillRect(33 + i * 128, 48, 78, 12);
          g.fillRect(33 + i * 128, 64, 78, 4);
        }
      }),
    [],
  );
  useLayoutEffect(() => {
    light.mapping = EquirectangularReflectionMapping;
    scene.environment = light;
    return () => {
      scene.environment = null;
      light.dispose();
    };
  }, [light, scene]);
  return (
    <group>
      <pointLight ref={flash} intensity={0} color="#ffbc55" />
      <directionalLight
        position={[1, 2, -4]}
        intensity={1.45}
        color="#ff8e54"
      />
      <pointLight
        position={[-1.5 * scale, 0.52 * scale, 0.2 * scale]}
        intensity={1.4 * scale ** 2}
        color="#ff8142"
      />
      <pointLight
        position={[1.5 * scale, 0.52 * scale, -0.3 * scale]}
        intensity={1.25 * scale ** 2}
        color="#ffc469"
      />
    </group>
  );
}

export function Lacquer({ rail = false }: { rail?: boolean }) {
  const wood = useMemo(() => {
    const tex = map(1024, 256, (g) => {
      g.fillStyle = "#682e26";
      g.fillRect(0, 0, 1024, 256);
      for (let j = 0; j < 800; j++) {
        g.fillStyle = j % 3 ? "#36152129" : "#fa95522b";
        for (let x = 0; x < 1024; x += 4) {
          const offset =
            3 * Math.sin(0.01227 * x + j * 0.03) +
            2 * Math.sin(j * 12 + x * 0.006136);
          g.fillRect(x, (j % 256) + Math.round(offset), 4, 1);
        }
      }
    });
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.repeat.set(rail ? 1 : 5, 1);
    tex.anisotropy = 8;
    return tex;
  }, [rail]);
  useLayoutEffect(() => () => wood.dispose(), [wood]);
  return (
    <meshStandardMaterial
      attach={rail ? "material-0" : "material"}
      map={wood}
      roughness={0.24}
    />
  );
}
