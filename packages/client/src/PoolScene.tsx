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
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Group } from "three";
import { Lounge } from "./Lounge";
import {
  PoolCamera,
  type PoolHudInsets,
  type PoolShotTiming,
} from "./PoolCamera";
import { PoolBallModel, PoolCueModel, poolKeyLight } from "./PoolPieces";
import { type PoolControls, PoolPointer } from "./PoolPointer";
import PoolTable from "./PoolTable";
import type { PoolCameraView } from "./poolCameraPreferences";
import { buildPoolFollow } from "./poolFollow";

const { ballRadius } = poolTable;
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
      <PoolBallModel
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
  pickLine,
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
  pickLine?: (angle: number) => void;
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
        <Lounge x={poolTable.length / 2} z={-poolTable.width / 2} sideways />
        <hemisphereLight args={["#fff4d9", "#61594a", 1.1]} />
        <directionalLight
          color="#fff0d4"
          intensity={2.15}
          position={[poolKeyLight.x, poolKeyLight.y, poolKeyLight.z]}
        />
        {pickLine && cue && (
          // biome-ignore lint/a11y/noStaticElementInteractions: The projected cloth duplicates the keyboard aim slider.
          <mesh
            position={[poolTable.length / 2, 0.002, -poolTable.width / 2]}
            rotation-x={-Math.PI / 2}
            onClick={({ point }) => {
              if (Math.hypot(point.x - cue.x, -point.z - cue.y) > ballRadius)
                pickLine(
                  (Math.atan2(-point.z - cue.y, point.x - cue.x) * 180) /
                    Math.PI,
                );
            }}
          >
            <planeGeometry args={[poolTable.length, poolTable.width]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        )}
        <PoolCamera
          view={cameraView}
          cue={cameraCue}
          direction={cameraDirection}
          follow={follow}
          hudInsets={hudInsets}
          shotTiming={shotTiming}
          reducedMotion={reducedMotion}
        />
        <PoolTable
          showFloor={false}
          onDraw={ready ? undefined : () => setReady(true)}
        />
        <PoolBalls
          balls={balls}
          playback={playback}
          shotTiming={shotTiming}
          reducedMotion={reducedMotion}
          placing={!!placement}
        />
        {cue && shot && (
          <PoolCueModel
            position={cue}
            shot={shot}
            showSpin={cameraView === "aim"}
          />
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
