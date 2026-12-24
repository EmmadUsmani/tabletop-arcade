import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  type AirHockeySeat,
  airHockeyPushSteps,
  airHockeyPushTarget,
  airHockeyStepMs,
  createAirHockey,
  moveAirHockeyMallet,
  type Vector2,
} from "@tabletop-arcade/shared";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import { type Group, MathUtils, type Mesh, PerspectiveCamera } from "three";
import { AirHockeyMallet, AirHockeyPuck } from "./AirHockeyPieces";
import { AirHockeyRink } from "./AirHockeyRink";
import { positionAirHockeyCamera } from "./airHockeyCamera";
import type { AirHockeyUpdates } from "./airHockeyUpdates";
import { Carrier, Escort, Sky } from "./Flight";

const initial = createAirHockey();
const cameraFlightSeconds = 0.6;

function Camera({
  seat,
  overhead,
}: {
  seat: AirHockeySeat;
  overhead: boolean;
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
  const aspect = size.width / size.height;

  useLayoutEffect(() => {
    if (
      camera instanceof PerspectiveCamera &&
      Number.isFinite(aspect) &&
      aspect > 0
    )
      positionAirHockeyCamera(camera, seat, aspect, flight.current.position);
  }, [camera, aspect, seat]);

  useFrame((_, delta) => {
    if (
      !(camera instanceof PerspectiveCamera) ||
      !Number.isFinite(aspect) ||
      aspect <= 0
    )
      return;
    const current = flight.current;
    if (current.to !== destination) {
      current.from = current.position;
      current.to = destination;
      current.elapsed = 0;
    } else if (current.position !== destination) {
      current.elapsed += delta;
    }
    if (current.position === destination) return;
    const progress = MathUtils.smootherstep(
      current.elapsed,
      0,
      cameraFlightSeconds,
    );
    current.position = motionPreference.matches
      ? destination
      : MathUtils.lerp(current.from, current.to, progress);
    positionAirHockeyCamera(camera, seat, aspect, current.position);
  });
  return null;
}

function Pieces({
  seat,
  updates,
  target,
  pushedAt,
  active,
}: {
  seat: AirHockeySeat;
  updates: AirHockeyUpdates | null;
  target: RefObject<Vector2 | undefined>;
  pushedAt: RefObject<number>;
  active: boolean;
}) {
  const puck = useRef<Mesh>(null);
  const wake = useRef<(Mesh | null)[]>([]);
  const history = useRef<{ x: number; y: number; t: number }[]>([]);
  const first = useRef<Group>(null);
  const second = useRef<Group>(null);
  const local = useRef(initial.mallets[seat]);

  useFrame((_, delta) => {
    const now = performance.now();
    const frame = updates?.sample(now) ?? initial;
    puck.current?.position.set(frame.puck.x, 0.01, frame.puck.y);
    const path = history.current;
    if (!path[0] || now - path[0].t > 8)
      path.unshift({ x: frame.puck.x, y: frame.puck.y, t: now });
    if (path.length > 24) path.pop();
    for (const [index, dot] of wake.current.entries()) {
      if (!dot) continue;
      const spot = path.find((q) => now - q.t > index * 9);
      dot.visible =
        !!spot &&
        Math.hypot(spot.x - frame.puck.x, spot.y - frame.puck.y) < 0.64;
      if (spot) dot.position.set(spot.x, 0.005, spot.y);
    }
    const aim = active ? target.current : undefined;
    const moving =
      aim && now - pushedAt.current < airHockeyPushSteps * airHockeyStepMs
        ? airHockeyPushTarget(seat, aim)
        : aim;
    local.current = moving
      ? moveAirHockeyMallet(local.current, moving, Math.min(delta, 0.05))
      : frame.mallets[seat];
    for (const index of [0, 1] as const) {
      const position = index === seat ? local.current : frame.mallets[index];
      const mallet = index === 0 ? first : second;
      mallet.current?.position.set(position.x, 0, position.y);
    }
  });

  return (
    <>
      {Array.from({ length: 12 }, (_, i) => (
        <mesh
          // biome-ignore lint/suspicious/noArrayIndexKey: Permanent trail sample slots.
          key={12 - i}
          ref={(m) => {
            wake.current[i] = m;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <circleGeometry args={[0.034 * (1 - i / 13), 18]} />
          <meshBasicMaterial
            color="#5457ba"
            transparent
            opacity={0.36 * (1 - i / 12)}
            depthWrite={false}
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

export default function AirHockeyScene({
  overhead,
  ...props
}: Parameters<typeof Pieces>[0] & { overhead: boolean }) {
  return (
    <Canvas camera={{ near: 0.1, far: 45 }} dpr={[1, 1.5]}>
      <Camera seat={props.seat} overhead={overhead} />
      <ambientLight intensity={1.5} />
      <directionalLight position={[-2, 4, 3]} intensity={2} />
      <group scale={0.7}>
        <Sky game="air_hockey" />
      </group>
      <group position={[0, -0.12, -0.35]} scale={[0.415, 0.42, 0.728]}>
        <Carrier game="air_hockey" />
      </group>
      {[-1, 1].map((i) => (
        <Escort
          key={i}
          p={[(props.seat === 0 ? -1 : 1) * 0.899, 0.02, i * 0.74]}
          yaw={((props.seat === 0 ? 1 : -1) * Math.PI) / 2 + i * 0.33}
          game={i === 1 ? "blackjack" : "air_hockey"}
          size={0.161}
          cheer={!props.active}
        />
      ))}
      <AirHockeyRink />
      <Pieces {...props} />
    </Canvas>
  );
}
