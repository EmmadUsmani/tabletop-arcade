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
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CanvasTexture, type Group, SRGBColorSpace } from "three";
import {
  PoolCamera,
  type PoolHudInsets,
  type PoolShotTiming,
} from "./PoolCamera";
import {
  cuePullback,
  cueSpinPoint,
  type PoolControls,
  PoolPointer,
} from "./PoolPointer";
import PoolTable from "./PoolTable";
import { poolBallColor } from "./poolBallColors";
import type { PoolCameraView } from "./poolCameraPreferences";
import { buildPoolFollow } from "./poolFollow";

const { ballRadius } = poolTable;
// Fixed scene coordinates shared by the key light and the cloth shadows.
const keyLight = { x: 0.8, y: 3.5, z: 1.35 };
const shadowX = (-keyLight.x * ballRadius) / keyLight.y;
const shadowZ = (-keyLight.z * ballRadius) / keyLight.y;
const shadowAngle = Math.atan2(-shadowZ, shadowX);
const shadowStretch =
  Math.hypot(keyLight.x, keyLight.y, keyLight.z) / keyLight.y;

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
    context.fillStyle = "#c8bea6";
    context.beginPath();
    context.moveTo(128, 55);
    context.quadraticCurveTo(131, 61, 137, 64);
    context.quadraticCurveTo(131, 67, 128, 73);
    context.quadraticCurveTo(125, 67, 119, 64);
    context.quadraticCurveTo(125, 61, 128, 55);
    context.fill();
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
        {/* The cue emblem starts just to the side of the break's strike point. */}
        <mesh rotation={number ? [0.64, 0.28, 0.47] : [0, Math.PI - 0.38, 0]}>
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
  shotTiming,
  reducedMotion,
  placing,
}: {
  balls: readonly PoolBall[];
  playback?: PoolPlayback;
  shotTiming?: PoolShotTiming;
  reducedMotion: boolean;
  placing: boolean;
}) {
  const groups = useRef<(Group | null)[]>([]);
  const spheres = useRef<(Group | null)[]>([]);
  const invalidate = useThree(({ invalidate }) => invalidate);

  // A new layout or replay may change only the poses sampled in useFrame.
  useLayoutEffect(() => {
    invalidate();
  });

  useLayoutEffect(() => {
    if (!shotTiming) return;
    const remaining = shotTiming.startsAt - performance.now();
    if (remaining <= 0) return;
    const timer = window.setTimeout(invalidate, Math.ceil(remaining) + 1);
    return () => window.clearTimeout(timer);
  }, [invalidate, shotTiming]);

  useFrame(() => {
    const elapsed = shotTiming ? performance.now() - shotTiming.startsAt : 0;
    const poseAt =
      playback &&
      samplePoolPlayback(
        playback,
        reducedMotion && elapsed >= 0 ? playback.durationMs : elapsed,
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
    if (
      playback &&
      !reducedMotion &&
      elapsed >= 0 &&
      elapsed < playback.durationMs
    ) {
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
  shotTiming,
  cue,
  cameraView,
  cameraCue,
  cameraDirection,
  firstContact,
  shot,
  targets,
  hudInsets,
  placement,
  controls,
  revision,
}: {
  balls?: readonly PoolBall[];
  playback?: PoolPlayback;
  shotTiming?: PoolShotTiming;
  cue?: PoolVector;
  cameraView: PoolCameraView;
  cameraCue?: PoolVector;
  cameraDirection: PoolVector;
  firstContact: number | null;
  shot?: PoolShot;
  targets: readonly number[];
  hudInsets?: PoolHudInsets;
  placement?: { position: PoolVector; legal: boolean };
  controls?: PoolControls;
  revision: number;
}) {
  const [ready, setReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  const preview = useMemo(
    () => (shot && cue ? previewPoolAim(balls, shot) : undefined),
    [balls, cue, shot],
  );
  const follow = useMemo(
    () =>
      playback && cameraView === "follow"
        ? buildPoolFollow(playback, firstContact)
        : undefined,
    [cameraView, firstContact, playback],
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
          view={cameraView}
          cue={cameraCue}
          direction={cameraDirection}
          follow={follow}
          hudInsets={hudInsets}
          shotTiming={shotTiming}
          reducedMotion={reducedMotion}
        />
        <PoolTable onDraw={ready ? undefined : () => setReady(true)} />
        <PoolBalls
          balls={balls}
          playback={playback}
          shotTiming={shotTiming}
          reducedMotion={reducedMotion}
          placing={!!placement}
        />
        {cue && shot && (
          <Cue position={cue} shot={shot} showSpin={cameraView === "aim"} />
        )}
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
