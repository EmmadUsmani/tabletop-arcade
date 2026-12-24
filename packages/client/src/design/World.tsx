import { useFrame, useThree } from "@react-three/fiber";
import type { RoomGame } from "@tabletop-arcade/shared";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  BackSide,
  CanvasTexture,
  Color,
  Fog,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  type WebGLRenderer,
} from "three";
import { worlds } from "./palette";

const domeVertex = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    vec4 clip = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
    gl_Position = clip.xyww;
  }
`;
const domeFragment = /* glsl */ `
  uniform vec3 sky;
  uniform vec3 zenith;
  varying vec3 vDirection;
  void main() {
    float height = normalize(vDirection).y;
    gl_FragColor = vec4(mix(sky, zenith, smoothstep(0.02, 0.55, height)), 1.0);
    #include <colorspace_fragment>
  }
`;

function drawBoard(game: RoomGame) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const pen = canvas.getContext("2d");
  if (!pen) return;
  const { sky, board } = worlds[game];
  pen.fillStyle = sky;
  pen.fillRect(0, 0, 256, 256);
  pen.fillStyle = board;
  if (game === "blackjack") {
    pen.fillRect(0, 0, 128, 128);
    pen.fillRect(128, 128, 128, 128);
  } else if (game === "pool") {
    pen.beginPath();
    pen.moveTo(128, 0);
    pen.lineTo(256, 128);
    pen.lineTo(128, 256);
    pen.lineTo(0, 128);
    pen.fill();
  } else {
    for (const [x, y] of [
      [64, 64],
      [192, 192],
    ] as const) {
      pen.beginPath();
      pen.arc(x, y, 58, 0, 2 * Math.PI);
      pen.fill();
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

/** Soft boxes and a tinted room, blurred once into the scene's reflections. */
function studioLight(gl: WebGLRenderer, game: RoomGame) {
  const room = new Scene();
  const { sky, set } = worlds[game];
  const sphere = new SphereGeometry(10, 24, 16);
  const plane = new PlaneGeometry(1, 1);
  const wall = new MeshBasicMaterial({
    side: BackSide,
    color: new Color(sky).lerp(new Color("#ffffff"), 0.8),
  });
  room.add(new Mesh(sphere, wall));
  const materials: MeshBasicMaterial[] = [wall];
  const box = (
    position: [number, number, number],
    size: [number, number],
    strength: number,
    tint = "#ffffff",
  ) => {
    const material = new MeshBasicMaterial({
      side: 2,
      color: new Color(tint).multiplyScalar(strength),
    });
    const panel = new Mesh(plane, material);
    panel.position.set(...position);
    panel.scale.set(size[0], size[1], 1);
    panel.lookAt(0, 0, 0);
    room.add(panel);
    materials.push(material);
  };
  box([-3, 7, 3], [5, 4], 7);
  box([5, 5, -4], [6, 1.2], 5);
  box([-7, 2, -3], [1.4, 5], 3);
  box([0, -8, 0], [16, 16], 0.75, set[1]);
  const generator = new PMREMGenerator(gl);
  const target = generator.fromScene(room, 0.025);
  generator.dispose();
  sphere.dispose();
  plane.dispose();
  for (const material of materials) material.dispose();
  return target;
}

/**
 * The world around a table: one saturated color, a giant game board for a
 * floor, and studio reflections. Colors glide when the game changes.
 */
export function World({
  game,
  floor,
  unit = 1,
  reach = 60,
}: {
  game: RoomGame;
  floor: number;
  unit?: number;
  reach?: number;
}) {
  const { camera, gl, invalidate, scene } = useThree();
  const dome = useRef<Mesh>(null);
  const ground = useRef<Mesh>(null);
  const board = useMemo(() => drawBoard(game), [game]);
  useEffect(() => () => board?.dispose(), [board]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: domeVertex,
        fragmentShader: domeFragment,
        side: BackSide,
        depthWrite: false,
        depthTest: false,
        uniforms: {
          sky: { value: new Color(worlds[game].sky) },
          zenith: { value: new Color(worlds[game].zenith) },
        },
      }),
    // The first game sets the starting color. Later ones glide in useFrame.
    // biome-ignore lint/correctness/useExhaustiveDependencies: see above
    [],
  );
  const goal = useMemo(
    () => ({
      sky: new Color(worlds[game].sky),
      zenith: new Color(worlds[game].zenith),
    }),
    [game],
  );

  useLayoutEffect(() => {
    const light = studioLight(gl, game);
    scene.environment = light.texture;
    scene.environmentIntensity = 0.62;
    invalidate();
    return () => {
      if (scene.environment === light.texture) scene.environment = null;
      light.dispose();
    };
  }, [game, gl, invalidate, scene]);

  useLayoutEffect(() => {
    const fog = new Fog(worlds[game].sky, reach * 0.28, reach * 0.92);
    if (scene.fog instanceof Fog) fog.color.copy(scene.fog.color);
    scene.fog = fog;
    return () => {
      if (scene.fog === fog) scene.fog = null;
    };
  }, [game, reach, scene]);

  useFrame((_, delta) => {
    const { sky, zenith } = material.uniforms;
    if (!sky || !zenith) return;
    const step = 1 - Math.exp(-7 * Math.min(delta, 0.05));
    const gap =
      Math.abs(sky.value.r - goal.sky.r) +
      Math.abs(sky.value.g - goal.sky.g) +
      Math.abs(sky.value.b - goal.sky.b);
    if (gap > 0.004) {
      sky.value.lerp(goal.sky, step);
      zenith.value.lerp(goal.zenith, step);
      invalidate();
    } else {
      sky.value.copy(goal.sky);
      zenith.value.copy(goal.zenith);
    }
    if (scene.fog) scene.fog.color.copy(sky.value);
    if (ground.current) {
      // Whole tiles only, so the board stays put while the floor follows.
      const tile = 4 * unit;
      ground.current.position.x = Math.round(camera.position.x / tile) * tile;
      ground.current.position.z = Math.round(camera.position.z / tile) * tile;
    }
  });

  const size = 2 * reach;
  const repeat = size / (4 * unit);
  if (board) board.repeat.set(repeat, repeat);
  return (
    <>
      <mesh
        ref={dome}
        material={material}
        frustumCulled={false}
        renderOrder={-10}
        raycast={() => null}
      >
        <sphereGeometry args={[1, 32, 20]} />
      </mesh>
      <mesh
        ref={ground}
        position={[0, floor, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={() => null}
      >
        <planeGeometry args={[size, size]} />
        <meshBasicMaterial key={game} map={board} toneMapped={false} />
      </mesh>
    </>
  );
}

let blobMap: CanvasTexture | undefined;
function blob() {
  if (blobMap) return blobMap;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const pen = canvas.getContext("2d");
  if (pen) {
    const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, "rgba(255,255,255,1)");
    fade.addColorStop(0.45, "rgba(255,255,255,0.72)");
    fade.addColorStop(0.75, "rgba(255,255,255,0.2)");
    fade.addColorStop(1, "rgba(255,255,255,0)");
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 128, 128);
  }
  blobMap = new CanvasTexture(canvas);
  return blobMap;
}

/** A painted contact shadow. It costs one quad and never swims. */
export function SoftShadow({
  position,
  size,
  color = "#4a0d2e",
  opacity = 0.4,
  rotation = 0,
}: {
  position: [number, number, number];
  size: [number, number];
  color?: string;
  opacity?: number;
  rotation?: number;
}) {
  return (
    <mesh
      position={position}
      rotation={[-Math.PI / 2, 0, rotation]}
      scale={[size[0], size[1], 1]}
      raycast={() => null}
    >
      <planeGeometry />
      <meshBasicMaterial
        color={color}
        alphaMap={null}
        map={blob()}
        transparent
        opacity={opacity}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}
