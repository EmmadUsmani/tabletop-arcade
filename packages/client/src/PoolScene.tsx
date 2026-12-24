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
import {
  PoolCamera,
  type PoolHudInsets,
  type PoolShotTiming,
} from "./PoolCamera";
import { PoolBallModel, PoolCueModel, poolKeyLight } from "./PoolPieces";
import { cuePullback, type PoolControls, PoolPointer } from "./PoolPointer";
import PoolTable from "./PoolTable";
import type { PoolCameraView } from "./poolCameraPreferences";
import { buildPoolFollow, poolReplayDirection } from "./poolFollow";
import { Studio } from "./Studio";
import { sound } from "./sound";

const { ballRadius } = poolTable;
// Retain the shaft through the camera move. The server's first frame,
// rather than a local release event, determines the instant of contact.
function Stroke({
  cue,
  playback,
  startsAt,
}: {
  cue: PoolVector;
  playback: PoolPlayback;
  startsAt: number;
}) {
  const shaft = useRef<Group>(null);
  const shot = useMemo(() => {
    const a = playback.frames[0]?.[0],
      b = playback.frames[1]?.[0];
    const speed = a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) / 540 : 0;
    return {
      direction: poolReplayDirection(playback),
      power: Math.min(1, speed),
      tipOffset: { x: 0, y: 0 },
    };
  }, [playback]);
  useFrame(({ invalidate }) => {
    if (!shaft.current) return;
    const time = performance.now() - startsAt;
    shaft.current.visible = time < 90;
    if (!shaft.current.visible) return;
    const strike = Math.min(1, Math.max(0, 1 + time / 170));
    shaft.current.position.x =
      -cuePullback(shot.power) * (1 - strike ** 2) -
      0.037 * strike ** 2 +
      Math.max(time, 0) * 0.00046;
    invalidate();
  });
  return (
    <PoolCueModel
      position={cue}
      shot={shot}
      showSpin={false}
      shaftRef={shaft}
    />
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

  const played = useRef(-1);
  useLayoutEffect(() => {
    played.current =
      shotTiming && shotTiming.startsAt < performance.now() - 120
        ? Math.floor(
            ((playback?.frames.length ?? 0) *
              (performance.now() - shotTiming.startsAt)) /
              (playback?.durationMs ?? 1),
          )
        : -1;
  }, [playback, shotTiming]);
  useFrame(() => {
    const elapsed = shotTiming ? performance.now() - shotTiming.startsAt : 0;
    if (playback && elapsed >= 0 && !reducedMotion) {
      const { frames, durationMs } = playback;
      const end = Math.min(
        frames.length - 1,
        Math.floor((elapsed / durationMs) * (frames.length - 1)),
      );
      if (played.current < 0) sound.play("double", 0.77);
      // A step in velocity between recorded server poses marks an impact.
      let impulse = 0,
        drop = false;
      for (let t = Math.max(2, played.current + 1, end - 9); t <= end; t++) {
        for (let i = 0; i < 16; i++) {
          const a = frames[t - 2]?.[i],
            b = frames[t - 1]?.[i],
            c = frames[t]?.[i];
          if (b && !c) drop = true;
          if (a && b && c)
            impulse = Math.max(
              impulse,
              Math.hypot(a[0] + c[0] - 2 * b[0], a[1] + c[1] - 2 * b[1]),
            );
        }
      }
      if (drop) sound.play("stack", 0.71);
      else if (impulse > 29)
        sound.play("click", 1.14, Math.min(1, impulse / 190));
      played.current = end;
    }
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
        <Studio />
        <hemisphereLight args={["#fff4d9", "#61594a", 1.19]} />
        <directionalLight
          color="#fff0d4"
          intensity={1.55}
          position={[poolKeyLight.x, poolKeyLight.y, poolKeyLight.z]}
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
        {cue && playback && shotTiming && !reducedMotion && (
          <Stroke
            cue={cue}
            playback={playback}
            startsAt={shotTiming.startsAt}
          />
        )}
        {cue && shot && (
          <PoolCueModel
            position={cue}
            shot={shot}
            showSpin={cameraView === "aim"}
          />
        )}
        {cue && shot && !preview && (
          <Line
            points={[
              [cue.x, 0.004, -cue.y],
              [
                cue.x + shot.direction.x * 0.46,
                0.004,
                -cue.y - shot.direction.y * 0.46,
              ],
            ]}
            color="#fff9da"
            transparent
            opacity={0.5}
            lineWidth={1.5}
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
