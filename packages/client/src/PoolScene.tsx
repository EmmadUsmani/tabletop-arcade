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
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Group } from "three";
import { NeutralToneMapping, Vector3 } from "three";
import { Burst, type BurstHandle } from "./design/Burst";
import { hats, type Mood, Pawn, useLife } from "./design/Pawn";
import { poolPieceColors } from "./design/palette";
import { PoolSet } from "./design/SetPieces";
import { StagedCamera } from "./design/StagedCamera";
import { World } from "./design/World";
import { homePoolRack } from "./homePoolMotion";
import {
  PoolCamera,
  type PoolHudInsets,
  type PoolShotTiming,
} from "./PoolCamera";
import { PoolBallModel, PoolCueModel } from "./PoolPieces";
import { cuePullback, type PoolControls, PoolPointer } from "./PoolPointer";
import PoolTable, { PoolLight, poolFloor } from "./PoolTable";
import { poolBallColor } from "./poolBallColors";
import type { PoolCameraView } from "./poolCameraPreferences";
import { buildPoolFollow, poolReplayDirection } from "./poolFollow";

const { ballRadius, length, width, pockets } = poolTable;

export type PoolPiece = { id: string; seat: number; mood: Mood; own: boolean };

// Standing room around the table, nearest the usual line of sight first.
const standing: readonly (readonly [number, number])[] = [
  [length / 2 - 0.35, 0.86],
  [length + 0.98, -width * 0.62],
  [length * 0.78, -width - 0.86],
  [length * 0.24, -width - 0.86],
  [-0.98, -width * 0.5],
  [length * 0.86, 0.9],
];

function Onlookers({
  pieces,
  gaze,
  hideOwn,
  winner,
}: {
  winner?: string;
  pieces: readonly PoolPiece[];
  gaze: RefObject<Vector3>;
  hideOwn: boolean;
}) {
  return pieces.map(({ id, seat, mood, own }) => {
    const [x, z] = standing[seat % standing.length] ?? [0, 1];
    if (own && hideOwn && !winner) return null;
    return (
      <Pawn
        key={id}
        color={poolPieceColors[seat % poolPieceColors.length] ?? "#ffffff"}
        hat={hats[seat % hats.length]}
        hatColor={seat === 5 ? "#ffd23f" : seat % 2 ? "#ffffff" : "#1f1140"}
        mood={mood}
        gaze={gaze}
        position={[x, poolFloor, z]}
        facing={Math.atan2(length / 2 - x, -width / 2 - z)}
        scale={1.36}
        phase={seat}
        shadow="#a55300"
      />
    );
  });
}

/** Confetti for whoever wins the rack. */
function Finale({
  at,
  color,
  burst,
}: {
  at: PoolVector;
  color: string;
  burst: RefObject<BurstHandle | null>;
}) {
  useEffect(() => {
    const colors = [color, "#ffffff", "#ff5d47", "#2f95ff"];
    const timers = [500, 1250, 2100, 3200].map((delay, round) =>
      window.setTimeout(() => {
        const side = round % 2 ? 0.55 : -0.55;
        burst.current?.pop([at.x + side, 0.1, at.y], colors, {
          count: 52,
          speed: 1.55,
          spread: 0.8,
        });
      }, delay),
    );
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [at, burst, color]);
  return null;
}

/** The replay begins with the cue really striking the ball. */
function StrikeCue({
  playback,
  shotTiming,
}: {
  playback: PoolPlayback;
  shotTiming: PoolShotTiming;
}) {
  const shaft = useRef<Group>(null);
  const root = useRef<Group>(null);
  const invalidate = useThree(({ invalidate }) => invalidate);
  const { cue, shot } = useMemo(
    () => ({
      cue: samplePoolPlayback(playback, 0)(0),
      shot: {
        direction: poolReplayDirection(playback),
        power: 0.55,
        tipOffset: { x: 0, y: 0 },
      },
    }),
    [playback],
  );
  useFrame(() => {
    const elapsed = performance.now() - shotTiming.startsAt;
    if (!shaft.current || !root.current) return;
    root.current.visible = elapsed < 420;
    if (elapsed > 420) return;
    const back = cuePullback(0.55);
    const swing = Math.min(1, Math.max(0, (elapsed + 130) / 130));
    const draw = Math.min(1, Math.max(0, (elapsed + 620) / 460));
    const through = Math.min(1, Math.max(0, elapsed / 130));
    const leave = Math.min(1, Math.max(0, (elapsed - 150) / 260));
    shaft.current.position.x =
      -(back + 0.035 * Math.sin((draw * Math.PI) / 2)) * (1 - swing ** 2.4) +
      0.045 * through -
      0.6 * leave ** 2;
    shaft.current.position.y = ballRadius + 0.22 * leave ** 2;
    invalidate();
  });
  if (!cue) return null;
  return (
    <group ref={root}>
      <PoolCueModel
        position={cue}
        shot={shot}
        showSpin={false}
        shaftRef={shaft}
      />
    </group>
  );
}
function nearestPocket(point: PoolVector) {
  let best: PoolVector = { x: 0, y: 0 };
  let distance = Infinity;
  for (const { center } of pockets) {
    const gap = Math.hypot(center.x - point.x, center.y - point.y);
    if (gap < distance) {
      distance = gap;
      best = center;
    }
  }
  return best;
}

function PoolBalls({
  balls,
  playback,
  shotTiming,
  reducedMotion,
  placing,
  burst,
  gaze,
}: {
  balls: readonly PoolBall[];
  playback?: PoolPlayback;
  shotTiming?: PoolShotTiming;
  reducedMotion: boolean;
  placing: boolean;
  burst: RefObject<BurstHandle | null>;
  gaze: RefObject<Vector3>;
}) {
  const rolling = useRef(new Map<number, PoolVector>());
  const sinking = useRef(new Map<number, { from: PoolVector; at: number }>());
  const struck = useRef<PoolPlayback>(undefined);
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
    if (playback && elapsed >= 0 && struck.current !== playback) {
      struck.current = playback;
      const white = poseAt?.(0);
      if (white && elapsed < 200)
        burst.current?.ring([white.x, 0.004, -white.y], "#ffffff", 0.16, 0.34);
    }
    if (!playback) {
      rolling.current.clear();
      sinking.current.clear();
      const white = balls.find(({ number }) => number === 0)?.position;
      if (white) gaze.current.set(white.x, 0, -white.y);
    }
    for (const ball of balls) {
      const group = groups.current[ball.number];
      if (!group) continue;
      const pose = poseAt?.(ball.number);
      const position = poseAt ? pose : ball.position;
      if (!position) {
        const last = rolling.current.get(ball.number);
        if (last && !reducedMotion && elapsed > 0) {
          // The frame a ball leaves the cloth is the moment to celebrate.
          rolling.current.delete(ball.number);
          sinking.current.set(ball.number, { from: last, at: elapsed });
          const pocket = nearestPocket(last);
          const white = ball.number === 0;
          const color = poolBallColor(ball.number);
          burst.current?.ring(
            [pocket.x, 0.058, -pocket.y],
            white ? "#ff5d47" : color,
            0.3,
            0.55,
          );
          if (!white)
            burst.current?.pop(
              [pocket.x, 0.05, -pocket.y],
              [color, "#ffffff", "#ffd23f"],
              { count: 26, speed: 1, spread: 0.7 },
            );
        }
        const sink = sinking.current.get(ball.number);
        const fall = sink ? (elapsed - sink.at) / 260 : 1;
        group.visible = fall < 1;
        if (sink && fall < 1) {
          const pocket = nearestPocket(sink.from);
          const slide = Math.min(1, fall * 1.8);
          group.position.set(
            sink.from.x + (pocket.x - sink.from.x) * slide * 0.7,
            -0.15 * fall * fall,
            -(sink.from.y + (pocket.y - sink.from.y) * slide * 0.7),
          );
          group.scale.setScalar(1 - 0.35 * fall);
        }
        continue;
      }
      group.visible = true;
      group.scale.setScalar(1);
      if (poseAt)
        rolling.current.set(ball.number, { x: position.x, y: position.y });
      if (ball.number === 0 && playback)
        gaze.current.set(position.x, 0, -position.y);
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
        color="#ffffff"
        lineWidth={3}
        dashed
        dashSize={0.022}
        gapSize={0.016}
        toneMapped={false}
        transparent
        opacity={0.85}
        depthWrite={false}
      />
      <Line
        points={[onCloth(contact), onCloth(objectEnd)]}
        color="#ffe14d"
        lineWidth={5}
        toneMapped={false}
        transparent
        opacity={1}
        depthWrite={false}
      />
      {cuePath.length > 1 && (
        <Line
          points={cuePath.map(onCloth)}
          color="#ffffff"
          lineWidth={5}
          toneMapped={false}
          transparent
          opacity={0.95}
          depthWrite={false}
        />
      )}
      <Billboard position={[ghost.x, ballRadius, -ghost.y]}>
        <mesh>
          <ringGeometry args={[ballRadius - 0.0034, ballRadius, 48]} />
          <meshBasicMaterial
            color={legal ? "#ffffff" : "#ff2f1c"}
            toneMapped={false}
            transparent
            opacity={legal ? 0.92 : 1}
            depthWrite={false}
          />
        </mesh>
      </Billboard>
      <mesh position={[contact.x, ballRadius, -contact.y]}>
        <sphereGeometry args={[0.0039, 12, 8]} />
        <meshBasicMaterial color="#ffe14d" toneMapped={false} />
      </mesh>
    </>
  );
}

function Life() {
  useLife(true);
  return null;
}

const rackedBalls: readonly PoolBall[] = homePoolRack;

export default function PoolScene({
  balls,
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
  pieces,
  winner,
}: {
  winner?: string;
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
  pieces: readonly PoolPiece[];
}) {
  const burst = useRef<BurstHandle>(null);
  const gaze = useRef(new Vector3(length / 4, 0, -width / 2));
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
    () =>
      shot && cue ? previewPoolAim(balls ?? rackedBalls, shot) : undefined,
    [balls, cue, shot],
  );
  const champion = playback
    ? undefined
    : pieces.find(({ id }) => id === winner);
  const championSeat = champion?.seat;
  const championSpot = useMemo(() => {
    if (championSeat === undefined) return;
    const [x, y] = standing[championSeat % standing.length] ?? [0, 1];
    return { x, y };
  }, [championSeat]);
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
        camera={{ near: 0.025, far: 60 }}
        frameloop="demand"
        dpr={[1, 1.5]}
        gl={{ toneMapping: NeutralToneMapping }}
      >
        <World game="pool" floor={poolFloor} unit={0.3} reach={26} />
        <PoolLight />
        <PoolSet floor={poolFloor} />
        <Life />
        <Onlookers
          pieces={pieces}
          gaze={gaze}
          winner={champion?.id}
          hideOwn={!!balls && cameraView !== "overhead"}
        />
        <Burst ref={burst} unit={0.24} />
        {champion && championSpot && !reducedMotion && (
          <Finale
            at={championSpot}
            color={poolPieceColors[champion.seat % 6] ?? "#ffffff"}
            burst={burst}
          />
        )}
        {balls ? (
          <PoolCamera
            view={cameraView}
            winner={championSpot}
            cue={cameraCue}
            direction={cameraDirection}
            follow={follow}
            hudInsets={hudInsets}
            shotTiming={shotTiming}
            reducedMotion={reducedMotion}
          />
        ) : (
          <StagedCamera
            position={[length / 2, 2.75, -width / 2 + 5.1]}
            target={[length / 2, 0, -width / 2]}
            fov={34}
          />
        )}
        <PoolTable onDraw={ready ? undefined : () => setReady(true)} />
        <PoolBalls
          balls={balls ?? rackedBalls}
          playback={playback}
          shotTiming={shotTiming}
          reducedMotion={reducedMotion}
          placing={!!placement}
          burst={burst}
          gaze={gaze}
        />
        {playback && shotTiming && !reducedMotion && (
          <StrikeCue playback={playback} shotTiming={shotTiming} />
        )}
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
              color={placement.legal ? "#ffffff" : "#ff4a36"}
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
