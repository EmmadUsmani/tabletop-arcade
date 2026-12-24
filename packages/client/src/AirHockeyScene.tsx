import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  type AirHockeySeat,
  airHockeyPushSteps,
  airHockeyPushTarget,
  airHockeyStepMs,
  airHockeyTable,
  createAirHockey,
  moveAirHockeyMallet,
  otherAirHockeySeat,
  type Vector2,
} from "@tabletop-arcade/shared";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import {
  type Group,
  MathUtils,
  type Mesh,
  type MeshStandardMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  Vector3,
} from "three";
import { AirHockeyMallet, AirHockeyPuck } from "./AirHockeyPieces";
import {
  AirHockeyLight,
  AirHockeyRink,
  airHockeyFloor,
  seatColors,
} from "./AirHockeyRink";
import { positionAirHockeyCamera } from "./airHockeyCamera";
import type { AirHockeyUpdates } from "./airHockeyUpdates";
import { Burst, type BurstHandle } from "./design/Burst";
import { type Hat, type Mood, Pawn } from "./design/Pawn";
import { AirHockeySet } from "./design/SetPieces";
import { StagedCamera, useArrival } from "./design/StagedCamera";
import { SoftShadow, World } from "./design/World";

const initial = createAirHockey();
const cameraFlightSeconds = 0.6;
const halfLength = airHockeyTable.length / 2;

type Feel = { shake: number; lean: number; punch: number };

function Camera({
  seat,
  overhead,
  feel,
}: {
  seat: AirHockeySeat;
  overhead: boolean;
  feel: RefObject<Feel>;
}) {
  const { camera, size } = useThree();
  const [motionPreference] = useState(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)"),
  );
  const destination = overhead ? 1 : 0;
  const flight = useRef({
    position: destination,
    from: destination,
    to: destination,
    elapsed: 0,
  });
  const arrival = useArrival(1.4);
  const aspect = size.width / size.height;

  // biome-ignore lint/correctness/useExhaustiveDependencies: The arrival helper reads refs only.
  useLayoutEffect(() => {
    if (
      camera instanceof PerspectiveCamera &&
      Number.isFinite(aspect) &&
      aspect > 0
    ) {
      arrival.begin((camera) => {
        camera.position.set(2.2, 2.5, seat === 0 ? 3.6 : -3.6);
        camera.lookAt(0, 0, 0);
        camera.fov = 36;
      });
      camera.clearViewOffset();
      positionAirHockeyCamera(camera, seat, aspect, flight.current.position);
    }
  }, [camera, aspect, seat]);

  useFrame((_, delta) => {
    if (
      !(camera instanceof PerspectiveCamera) ||
      !Number.isFinite(aspect) ||
      aspect <= 0
    )
      return;
    const current = flight.current;
    const step = Math.min(delta, 0.05);
    if (current.to !== destination) {
      current.from = current.position;
      current.to = destination;
      current.elapsed = 0;
    } else if (current.position !== destination) {
      current.elapsed += step;
      const progress = MathUtils.smootherstep(
        current.elapsed,
        0,
        cameraFlightSeconds,
      );
      current.position = motionPreference.matches
        ? destination
        : MathUtils.lerp(current.from, current.to, progress);
    }
    camera.clearViewOffset();
    positionAirHockeyCamera(camera, seat, aspect, current.position);
    if (motionPreference.matches) return;

    // Lean with your mallet, and feel the hits and goals.
    const side = seat === 0 ? 1 : -1;
    const near = 1 - current.position;
    const { lean, punch } = feel.current;
    camera.position.x += lean * 0.13 * near;
    camera.rotation.y += lean * 0.045 * near * side;
    camera.position.y -= punch * 0.05 * near;
    camera.position.z -= side * punch * 0.12 * near;
    const jolt = feel.current.shake ** 2;
    if (jolt > 0.0001) {
      const now = performance.now();
      camera.position.x += Math.sin(now * 0.071) * 0.014 * jolt;
      camera.position.y += Math.sin(now * 0.093 + 1) * 0.012 * jolt;
      camera.rotation.z += Math.sin(now * 0.058 + 2) * 0.012 * jolt;
    }
    if (arrival.blend(delta)) return;
  });
  return null;
}

const crowd: readonly {
  at: readonly [number, number];
  color: string;
  hat: Hat;
  hatColor: string;
}[] = [
  { at: [-1.24, -0.95], color: "#ffd23f", hat: "party", hatColor: "#ff5d47" },
  { at: [-1.36, -0.42], color: "#ff8ac4", hat: "bobble", hatColor: "#1f1140" },
  { at: [1.24, -0.98], color: "#2f95ff", hat: "bow", hatColor: "#ffffff" },
  { at: [1.36, -0.46], color: "#ffffff", hat: "top", hatColor: "#1f1140" },
  { at: [-1.72, 0.34], color: "#b4dc3a", hat: "band", hatColor: "#1f1140" },
  { at: [1.72, 0.3], color: "#ff8420", hat: "phones", hatColor: "#ffffff" },
];
const trailLength = 12;

function Pieces({
  seat,
  updates,
  target,
  pushedAt,
  active,
  feel,
  lastGoal,
  winner,
}: {
  seat: AirHockeySeat;
  updates: AirHockeyUpdates | null;
  target: RefObject<Vector2 | undefined>;
  pushedAt: RefObject<number>;
  active: boolean;
  feel: RefObject<Feel>;
  /** The seat that just scored, while the celebration lasts. */
  lastGoal: AirHockeySeat | null;
  winner: AirHockeySeat | null;
}) {
  const puck = useRef<Mesh>(null);
  const first = useRef<Group>(null);
  const second = useRef<Group>(null);
  const rival = useRef<Group>(null);
  const local = useRef(initial.mallets[seat]);
  const burst = useRef<BurstHandle>(null);
  const bars = [
    useRef<MeshStandardMaterial>(null),
    useRef<MeshStandardMaterial>(null),
  ] as const;
  const trail = useRef<(Mesh | null)[]>([]);
  const path = useRef<Vector3[]>([]);
  const gaze = useRef(new Vector3());
  const motion = useRef({
    score: undefined as readonly [number, number] | undefined,
    puck: { x: 0, y: 0 },
    heading: { x: 0, y: 0 },
    quietUntil: 0,
    squash: [0, 0] as [number, number],
    glow: [0, 0] as [number, number],
    encoreAt: 0,
    encoreFor: 0 as AirHockeySeat,
  });
  const [still] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const opponent = otherAirHockeySeat(seat);
  const farSide = seat === 0 ? -1 : 1;

  function celebrate(scorer: AirHockeySeat) {
    // The puck went in at the other player's end.
    const end = scorer === 0 ? -1 : 1;
    const color = seatColors[scorer];
    const z = end * (halfLength + 0.03);
    burst.current?.pop([0, 0.07, z], [color, "#ffd23f", "#ffffff", color], {
      count: 90,
      speed: 1.25,
      spread: 1.4,
      toward: [0, 0.4, -end * 2.1],
    });
    burst.current?.ring([0, 0.006, z], color, 0.95, 0.75);
    burst.current?.ring([0, 0.007, z], "#ffffff", 0.7, 0.5);
    motion.current.glow[scorer === 0 ? 1 : 0] = 1;
    motion.current.encoreAt = performance.now() + 240;
    motion.current.encoreFor = scorer;
    feel.current.shake = scorer === seat ? 0.85 : 1.15;
    feel.current.punch = scorer === seat ? 1 : 0;
  }

  useFrame((_, delta) => {
    const now = performance.now();
    const step = Math.min(delta, 0.05);
    const frame = updates?.sample(now) ?? initial;
    const latest = updates?.latest;
    const state = motion.current;
    puck.current?.position.set(frame.puck.x, 0.01, frame.puck.y);
    if (puck.current)
      puck.current.rotation.y +=
        step * 3 * Math.hypot(state.heading.x, state.heading.y);
    gaze.current.set(frame.puck.x, 0, frame.puck.y);
    const aim = active ? target.current : undefined;
    const moving =
      aim && now - pushedAt.current < airHockeyPushSteps * airHockeyStepMs
        ? airHockeyPushTarget(seat, aim)
        : aim;
    local.current = moving
      ? moveAirHockeyMallet(local.current, moving, step)
      : frame.mallets[seat];

    const { score } = latest ?? initial;
    if (state.score && !still) {
      if (score[0] === state.score[0] + 1) celebrate(0);
      else if (score[1] === state.score[1] + 1) celebrate(1);
    }
    state.score = score;
    if (state.encoreAt && now > state.encoreAt) {
      state.encoreAt = 0;
      const { encoreFor } = state;
      const end = encoreFor === 0 ? -1 : 1;
      for (const x of [-0.6, 0.6])
        burst.current?.pop(
          [x, 0.06, end * halfLength * 0.55],
          [seatColors[encoreFor], "#ffffff", "#ffd23f"],
          { count: 34, speed: 1.05, spread: 0.7 },
        );
    }

    // Read hits from the puck's change of heading.
    if (delta > 0) {
      const velocity = {
        x: (frame.puck.x - state.puck.x) / delta,
        y: (frame.puck.y - state.puck.y) / delta,
      };
      const jump = Math.hypot(
        frame.puck.x - state.puck.x,
        frame.puck.y - state.puck.y,
      );
      const change = Math.hypot(
        velocity.x - state.heading.x,
        velocity.y - state.heading.y,
      );
      if (jump > 0.32) {
        path.current.length = 0;
        state.heading = { x: 0, y: 0 };
      } else {
        if (change > 1.15 && now > state.quietUntil && !still) {
          state.quietUntil = now + 130;
          const force = Math.min(1, change / 5);
          const struck = ([0, 1] as const).find((index) => {
            const at = index === seat ? local.current : frame.mallets[index];
            return Math.hypot(at.x - frame.puck.x, at.y - frame.puck.y) < 0.2;
          });
          burst.current?.ring(
            [frame.puck.x, 0.005, frame.puck.y],
            struck === undefined ? "#8468ff" : seatColors[struck],
            0.1 + 0.16 * force,
            0.32,
          );
          if (struck !== undefined) {
            state.squash[struck] = 0.3 + 0.7 * force;
            if (struck === seat)
              feel.current.shake = Math.max(feel.current.shake, 0.55 * force);
            if (force > 0.55)
              burst.current?.pop(
                [frame.puck.x, 0.02, frame.puck.y],
                ["#ffffff", seatColors[struck]],
                { count: 7, speed: 0.5, spread: 1.3 },
              );
          }
        }
        state.heading = {
          x: MathUtils.lerp(state.heading.x, velocity.x, 0.5),
          y: MathUtils.lerp(state.heading.y, velocity.y, 0.5),
        };
      }
      state.puck = frame.puck;
    }

    path.current.unshift(new Vector3(frame.puck.x, 0, frame.puck.y));
    path.current.length = Math.min(path.current.length, trailLength * 2);
    const speed = Math.hypot(state.heading.x, state.heading.y);
    for (const [index, dot] of trail.current.entries()) {
      const point = path.current[index * 2 + 1];
      if (!dot) continue;
      const strength = MathUtils.clamp((speed - 0.5) / 2, 0, 1);
      dot.visible = !!point && strength > 0 && !still;
      if (!point) continue;
      const fade = 1 - index / trailLength;
      dot.position.set(point.x, 0.0026 + index * 0.0001, point.z);
      dot.scale.setScalar(airHockeyTable.puckRadius * (0.35 + 0.6 * fade));
      (dot.material as MeshStandardMaterial).opacity = 0.36 * fade * strength;
    }

    for (const index of [0, 1] as const) {
      const position = index === seat ? local.current : frame.mallets[index];
      const mallet = (index === 0 ? first : second).current;
      state.squash[index] = MathUtils.damp(state.squash[index], 0, 11, step);
      if (mallet) {
        mallet.position.set(position.x, 0, position.y);
        const squash = state.squash[index];
        mallet.scale.set(
          1 + squash * 0.13,
          1 - squash * 0.24,
          1 + squash * 0.13,
        );
      }
      state.glow[index] = MathUtils.damp(state.glow[index], 0, 1.7, step);
      const bar = bars[index].current;
      if (bar)
        bar.emissiveIntensity =
          state.glow[index] * (1.2 + 0.8 * Math.sin(now * 0.025));
    }
    feel.current.lean = MathUtils.damp(
      feel.current.lean,
      local.current.x,
      5,
      step,
    );
    feel.current.shake = MathUtils.damp(feel.current.shake, 0, 5, step);
    feel.current.punch = MathUtils.damp(feel.current.punch, 0, 2, step);

    if (rival.current) {
      const at = frame.mallets[opponent];
      rival.current.position.x = MathUtils.damp(
        rival.current.position.x,
        at.x * 0.45,
        7,
        step,
      );
      rival.current.rotation.z = MathUtils.damp(
        rival.current.rotation.z,
        (at.x * 0.45 - rival.current.position.x) * -0.9,
        8,
        step,
      );
    }
  });

  const champion = winner ?? lastGoal;
  const rivalMood: Mood =
    champion === null ? "idle" : champion === opponent ? "happy" : "sad";
  return (
    <>
      <AirHockeyRink bars={bars} />
      <Burst ref={burst} unit={0.25} />
      <group
        ref={rival}
        position={[0, airHockeyFloor, farSide * (halfLength + 0.66)]}
      >
        <Pawn
          color={seatColors[opponent]}
          hat={opponent === 1 ? "phones" : "cap"}
          hatColor={opponent === 1 ? "#1f1140" : "#ffffff"}
          mood={rivalMood}
          gaze={gaze}
          facing={farSide === -1 ? 0 : Math.PI}
          scale={1.2}
          phase={1}
          shadow="#26108f"
        />
      </group>
      {crowd.map(({ at: [x, z], color, hat, hatColor }, index) => (
        <Pawn
          key={color}
          color={color}
          hat={hat}
          hatColor={hatColor}
          mood={champion === null ? "idle" : "happy"}
          gaze={gaze}
          position={[x, airHockeyFloor, z * -farSide]}
          facing={Math.atan2(-x, -z * -farSide)}
          scale={0.88}
          phase={index + 2}
          shadow="#26108f"
        />
      ))}
      <SoftShadowUnder />
      {Array.from({ length: trailLength }, (_, index) => index).map((index) => (
        <mesh
          key={index}
          ref={(dot) => {
            trail.current[index] = dot;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <circleGeometry args={[1, 24]} />
          <meshBasicMaterial
            color="#8468ff"
            transparent
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
      <AirHockeyPuck position={initial.puck} meshRef={puck} />
      <AirHockeyMallet
        position={initial.mallets[0]}
        seat={0}
        groupRef={first}
      />
      <AirHockeyMallet
        position={initial.mallets[1]}
        seat={1}
        groupRef={second}
      />
    </>
  );
}

function SoftShadowUnder() {
  return (
    <SoftShadow
      position={[0, airHockeyFloor + 0.008, 0]}
      size={[1.5, 2.5]}
      color="#26108f"
      opacity={0.45}
    />
  );
}

export default function AirHockeyScene({
  overhead,
  waiting,
  ...props
}: Omit<Parameters<typeof Pieces>[0], "feel"> & {
  overhead: boolean;
  /** Before the first face-off, frame the whole table beside the panel. */
  waiting: boolean;
}) {
  const feel = useRef<Feel>({ shake: 0, lean: 0, punch: 0 });
  return (
    <Canvas
      camera={{ near: 0.05, far: 50 }}
      dpr={[1, 1.5]}
      shadows="percentage"
      gl={{ toneMapping: NeutralToneMapping }}
    >
      {waiting ? (
        <StagedCamera
          position={[0.5, 2.5, 4.5]}
          target={[0, 0.02, -0.1]}
          fov={36}
        />
      ) : (
        <Camera seat={props.seat} overhead={overhead} feel={feel} />
      )}
      <World game="air_hockey" floor={airHockeyFloor} unit={0.24} reach={20} />
      <AirHockeyLight />
      <group rotation={[0, props.seat === 0 ? 0 : Math.PI, 0]}>
        <AirHockeySet floor={airHockeyFloor} />
      </group>
      <Pieces {...props} feel={feel} />
    </Canvas>
  );
}
