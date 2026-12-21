import { Billboard, Line } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  type PoolAimPreview,
  type PoolBall,
  type PoolPlayback,
  type PoolShot,
  type PoolVector,
  poolIdentityOrientation,
  poolTable,
  previewPoolAim,
  samplePoolPlayback,
} from "@tabletop-arcade/shared";
import {
  type Ref,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  CanvasTexture,
  type Group,
  PerspectiveCamera,
  SRGBColorSpace,
  Vector3,
} from "three";
import {
  cuePullback,
  cueSpinPoint,
  type PoolControls,
  PoolPointer,
} from "./PoolPointer";
import PoolTable from "./PoolTable";
import { poolBallColor } from "./poolBallColors";
import { poolRailWidth } from "./poolTableGeometry";

const { length, width, ballRadius } = poolTable;
const tableCenter = { x: length / 2, y: width / 2 };
const defaultDirection = { x: 1, y: 0 };
// Fixed scene coordinates shared by the key light and the cloth shadows.
const keyLight = { x: 0.8, y: 3.5, z: 1.35 };
const shadowX = (-keyLight.x * ballRadius) / keyLight.y;
const shadowZ = (-keyLight.z * ballRadius) / keyLight.y;
const shadowAngle = Math.atan2(-shadowZ, shadowX);
const shadowStretch =
  Math.hypot(keyLight.x, keyLight.y, keyLight.z) / keyLight.y;

export type PoolHudInsets = { top: number; bottom: number };

function distanceToEdge(
  from: PoolVector,
  direction: PoolVector,
  inset: number,
) {
  const edgeX = direction.x > 0 ? length - inset : inset;
  const edgeY = direction.y > 0 ? width - inset : inset;
  return Math.min(
    direction.x === 0 ? Infinity : (edgeX - from.x) / direction.x,
    direction.y === 0 ? Infinity : (edgeY - from.y) / direction.y,
  );
}

function PoolCamera({
  cue,
  direction,
  hudInsets,
}: {
  cue?: PoolVector;
  direction: PoolVector;
  hudInsets?: PoolHudInsets;
}) {
  const { camera, size, invalidate } = useThree();

  useLayoutEffect(() => {
    if (
      !(camera instanceof PerspectiveCamera) ||
      size.width === 0 ||
      size.height === 0
    )
      return;
    const portrait = size.width < size.height;
    camera.clearViewOffset();
    if (cue) {
      camera.fov = portrait ? 54 : 42;
      const behindCue = distanceToEdge(
        cue,
        { x: -direction.x, y: -direction.y },
        0,
      );
      camera.position.set(
        cue.x - direction.x * 0.42,
        0.137 + Math.max(0, 0.24 - behindCue) * 0.9,
        -cue.y + direction.y * 0.42,
      );
      camera.up.set(0, 1, 0);
      camera.lookAt(
        cue.x + direction.x * 0.84,
        ballRadius,
        -cue.y - direction.y * 0.84,
      );
      const offset = portrait
        ? size.height < 760
          ? 0.15
          : 0.12
        : size.height < 480
          ? 0.1
          : 0.035;
      camera.setViewOffset(
        size.width,
        size.height,
        0,
        size.height * offset,
        size.width,
        size.height,
      );
      if (portrait && hudInsets) {
        camera.updateMatrixWorld();
        const grip = new Vector3(
          cue.x - direction.x * 0.15,
          ballRadius,
          -cue.y + direction.y * 0.15,
        ).project(camera);
        const gripY = ((1 - grip.y) * size.height) / 2;
        const lift = Math.max(0, gripY - (size.height - hudInsets.bottom - 16));
        if (lift > 0)
          camera.setViewOffset(
            size.width,
            size.height,
            0,
            size.height * offset + lift,
            size.width,
            size.height,
          );
      }
    } else {
      camera.fov = 42;
      const aspect = size.width / size.height;
      const onScreenWidth = portrait ? width : length;
      const onScreenHeight = portrait ? length : width;
      // Short landscape layouts leave space beside the table for controls.
      const insets = portrait || size.height > 480 ? hudInsets : undefined;
      const defaultHeight = portrait
        ? Math.min(0.62, Math.max(0.42, 1 - 300 / size.height))
        : Math.min(0.73, Math.max(0.38, 1 - 215 / size.height));
      const tableHeight = insets
        ? Math.min(
            portrait ? 0.62 : 0.73,
            Math.max(0.2, 1 - (insets.top + insets.bottom + 24) / size.height),
          )
        : defaultHeight;
      const height =
        Math.max(
          (onScreenWidth + 2 * poolRailWidth) / (aspect * 0.86),
          (onScreenHeight + 2 * poolRailWidth) / tableHeight,
        ) /
        (2 * Math.tan((Math.PI * camera.fov) / 360));
      camera.position.set(tableCenter.x, height, -tableCenter.y);
      camera.up.set(portrait ? 1 : 0, 0, portrait ? 0 : -1);
      camera.lookAt(tableCenter.x, 0, -tableCenter.y);
      const offset = insets
        ? (insets.bottom - insets.top) / 2
        : size.height * (portrait ? (size.height < 760 ? 0.095 : 0.065) : 0.01);
      camera.setViewOffset(
        size.width,
        size.height,
        0,
        offset,
        size.width,
        size.height,
      );
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    invalidate();
  }, [camera, cue, direction, hudInsets, invalidate, size.width, size.height]);

  return null;
}

function ballTexture(number: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  const stripe = number > 8;
  const color = poolBallColor(number);
  context.fillStyle = stripe ? "#f8f4de" : color;
  context.fillRect(0, 0, canvas.width, canvas.height);
  if (stripe) {
    context.fillStyle = color;
    context.fillRect(0, 33, canvas.width, 62);
  }
  if (number) {
    for (const x of [0, 64, 128, 192, 256]) {
      context.fillStyle = "#fff6df";
      context.beginPath();
      context.arc(x, 64, 20, 0, 2 * Math.PI);
      context.fill();
      context.fillStyle = "#21211e";
      context.font = "bold 24px Arial";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(String(number), x, 65);
    }
  } else {
    context.fillStyle = "#a63a36";
    for (const [x, y] of [
      [0, 64],
      [64, 64],
      [128, 64],
      [192, 64],
      [256, 64],
      [32, 25],
      [160, 103],
    ] as const) {
      context.beginPath();
      context.arc(x, y, 5, 0, 2 * Math.PI);
      context.fill();
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function Ball({
  number,
  position,
  groupRef,
  sphereRef,
}: Pick<PoolBall, "number" | "position"> & {
  groupRef: Ref<Group>;
  sphereRef: Ref<Group>;
}) {
  const texture = useMemo(() => ballTexture(number), [number]);
  useEffect(() => () => texture?.dispose(), [texture]);

  return (
    <group ref={groupRef} position={[position.x, 0, -position.y]}>
      <mesh
        rotation={[-Math.PI / 2, 0, shadowAngle]}
        position={[shadowX, 0.0014, shadowZ]}
        scale={[shadowStretch, 1, 1]}
      >
        <circleGeometry args={[ballRadius, 18]} />
        <meshBasicMaterial
          color="#0a2119"
          transparent
          opacity={0.38}
          depthWrite={false}
        />
      </mesh>
      <group ref={sphereRef} position={[0, ballRadius, 0]}>
        <mesh rotation={[0.64, 0.28, 0.47]}>
          <sphereGeometry args={[ballRadius, 32, 24]} />
          <meshStandardMaterial
            map={texture}
            color={texture ? "#fff" : poolBallColor(number)}
            roughness={0.36}
          />
        </mesh>
      </group>
    </group>
  );
}

function PoolBalls({
  balls,
  playback,
  playbackClock,
  placing,
}: {
  balls: readonly PoolBall[];
  playback?: PoolPlayback;
  playbackClock: RefObject<{ startedAt: number }>;
  placing: boolean;
}) {
  const groups = useRef<(Group | null)[]>([]);
  const spheres = useRef<(Group | null)[]>([]);
  const reducedMotion = useRef(false);
  const invalidate = useThree(({ invalidate }) => invalidate);

  // A new layout or replay may change only the poses sampled in useFrame.
  useLayoutEffect(() => {
    invalidate();
  });

  useLayoutEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    function update() {
      reducedMotion.current = preference.matches;
      invalidate();
    }
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, [invalidate]);

  useFrame(() => {
    const elapsed = performance.now() - playbackClock.current.startedAt;
    const poseAt =
      playback &&
      samplePoolPlayback(
        playback,
        reducedMotion.current ? playback.durationMs : elapsed,
      );
    for (const ball of balls) {
      const group = groups.current[ball.number];
      if (!group) continue;
      const pose = poseAt?.(ball.number);
      const position = poseAt ? pose : ball.position;
      group.visible = position !== null;
      if (!position) continue;
      group.position.set(position.x, 0, -position.y);
      const { x, y, z, w } =
        pose?.orientation ?? ball.orientation ?? poolIdentityOrientation;
      // Simulation y points along the cloth and z points up. Three uses Y up.
      spheres.current[ball.number]?.quaternion.set(x, z, -y, w);
    }
    if (playback && !reducedMotion.current && elapsed < playback.durationMs) {
      invalidate();
    }
  });

  return balls
    .filter(({ number }) => !placing || number !== 0)
    .map((ball) => (
      <Ball
        key={ball.number}
        {...ball}
        groupRef={(group) => {
          groups.current[ball.number] = group;
        }}
        sphereRef={(sphere) => {
          spheres.current[ball.number] = sphere;
        }}
      />
    ));
}

function Cue({
  position,
  shot: { direction, power, tipOffset },
  showSpin,
}: {
  position: PoolVector;
  shot: PoolShot;
  showSpin: boolean;
}) {
  const pullback = cuePullback(power);
  return (
    <group
      position={[position.x, 0, -position.y]}
      rotation={[0, Math.atan2(direction.y, direction.x), 0]}
    >
      {showSpin && (
        <mesh position={cueSpinPoint(tipOffset)}>
          <sphereGeometry args={[0.0042, 16, 10]} />
          <meshBasicMaterial color="#9a3e35" />
        </mesh>
      )}
      <group
        position={[
          -pullback,
          ballRadius * (1 + tipOffset.y * 0.68),
          tipOffset.x * ballRadius * 0.68,
        ]}
      >
        <mesh position={[-0.29, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.0055, 0.0105, 0.56, 16]} />
          <meshStandardMaterial color="#cda36d" roughness={0.4} />
        </mesh>
        <mesh position={[-0.003, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.0057, 0.0057, 0.016, 16]} />
          <meshStandardMaterial color="#e4d3af" roughness={0.44} />
        </mesh>
        <mesh position={[0.007, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.0057, 0.0057, 0.004, 16]} />
          <meshStandardMaterial color="#7593a1" roughness={0.82} />
        </mesh>
        <mesh position={[-0.705, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.0105, 0.015, 0.27, 16]} />
          <meshStandardMaterial color="#50312a" roughness={0.57} />
        </mesh>
      </group>
    </group>
  );
}

function AimGuide({
  cue,
  preview: { ghost, contact, objectEnd, cuePath },
  legal,
}: {
  cue: PoolVector;
  preview: PoolAimPreview;
  legal: boolean;
}) {
  const onCloth = ({ x, y }: PoolVector): [number, number, number] => [
    x,
    0.003,
    -y,
  ];
  return (
    <>
      <Line
        points={[onCloth(cue), onCloth(ghost)]}
        color="#f2ebcc"
        lineWidth={1.4}
        transparent
        opacity={0.55}
        depthWrite={false}
      />
      <Line
        points={[onCloth(contact), onCloth(objectEnd)]}
        color="#ffce7e"
        lineWidth={2}
        transparent
        opacity={0.85}
        depthWrite={false}
      />
      {cuePath.length > 1 && (
        <Line
          points={cuePath.map(onCloth)}
          color="#9cecdf"
          lineWidth={2}
          transparent
          opacity={0.9}
          depthWrite={false}
        />
      )}
      <Billboard position={[ghost.x, ballRadius, -ghost.y]}>
        <mesh>
          <ringGeometry args={[ballRadius - 0.0024, ballRadius, 40]} />
          <meshBasicMaterial
            color={legal ? "#fff5d6" : "#ff614f"}
            transparent
            opacity={legal ? 0.66 : 0.92}
            depthWrite={false}
          />
        </mesh>
      </Billboard>
      <mesh position={[contact.x, ballRadius, -contact.y]}>
        <sphereGeometry args={[0.0039, 12, 8]} />
        <meshBasicMaterial color="#ffce7e" />
      </mesh>
    </>
  );
}

export default function PoolScene({
  balls = [],
  playback,
  playbackClock,
  cue,
  aimCamera,
  shot,
  targets,
  hudInsets,
  placement,
  controls,
  revision,
}: {
  balls?: readonly PoolBall[];
  playback?: PoolPlayback;
  playbackClock: RefObject<{ startedAt: number }>;
  cue?: PoolVector;
  aimCamera: boolean;
  shot?: PoolShot;
  targets: readonly number[];
  hudInsets?: PoolHudInsets;
  placement?: { position: PoolVector; legal: boolean };
  controls?: PoolControls;
  revision: number;
}) {
  const [ready, setReady] = useState(false);
  const preview = useMemo(
    () => (shot && cue ? previewPoolAim(balls, shot) : undefined),
    [balls, cue, shot],
  );
  return (
    <>
      <Canvas
        aria-hidden="true"
        camera={{ near: 0.025, far: 30 }}
        frameloop="demand"
        dpr={[1, 1.5]}
      >
        <fog attach="fog" args={["#272921", 3.8, 12]} />
        <hemisphereLight args={["#fff4d9", "#61594a", 1.58]} />
        <directionalLight
          color="#fff0d4"
          intensity={2.15}
          position={[keyLight.x, keyLight.y, keyLight.z]}
        />
        <PoolCamera
          cue={aimCamera ? cue : undefined}
          direction={
            aimCamera ? (shot?.direction ?? defaultDirection) : defaultDirection
          }
          hudInsets={hudInsets}
        />
        <PoolTable onDraw={ready ? undefined : () => setReady(true)} />
        <PoolBalls
          balls={balls}
          playback={playback}
          playbackClock={playbackClock}
          placing={!!placement}
        />
        {cue && shot && <Cue position={cue} shot={shot} showSpin={aimCamera} />}
        {cue && preview && (
          <AimGuide
            cue={cue}
            preview={preview}
            legal={targets.includes(preview.objectBall)}
          />
        )}
        {placement && (
          <mesh
            position={[placement.position.x, ballRadius, -placement.position.y]}
          >
            <sphereGeometry args={[ballRadius, 24, 16]} />
            <meshStandardMaterial
              color={placement.legal ? "#fff5da" : "#e57359"}
              transparent
              opacity={0.85}
            />
          </mesh>
        )}
        {controls && (
          <PoolPointer
            key={revision}
            cue={cue}
            shot={shot}
            controls={controls}
          />
        )}
      </Canvas>
      {!ready && <p className="preview-status">Loading 3D preview…</p>}
    </>
  );
}
