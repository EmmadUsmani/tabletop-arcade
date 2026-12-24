import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  type AirHockeySeat,
  airHockeyPushSteps,
  airHockeyPushTarget,
  airHockeyStepMs,
  clampAirHockeyMallet,
  createAirHockey,
  moveAirHockeyMallet,
  type Vector2,
} from "@tabletop-arcade/shared";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import {
  type Group,
  MathUtils,
  type Mesh,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Vector2 as Screen,
  Vector3,
} from "three";
import { AirHockeyMallet, AirHockeyPuck } from "./AirHockeyPieces";
import { AirHockeyRink } from "./AirHockeyRink";
import { positionAirHockeyCamera } from "./airHockeyCamera";
import type { AirHockeyUpdates } from "./airHockeyUpdates";
import { Studio } from "./Studio";
import { sound } from "./sound";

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
  const { gl, camera } = useThree();
  useLayoutEffect(() => {
    const el = gl.domElement;
    const ray = new Raycaster(),
      point = new Vector3(),
      surface = new Plane(new Vector3(0, 1, 0));
    function move(e: PointerEvent) {
      if (!active || document.pointerLockElement || !e.isPrimary) return;
      const r = el.getBoundingClientRect();
      ray.setFromCamera(
        new Screen(
          (2 * (e.clientX - r.left)) / r.width - 1,
          1 - (2 * (e.clientY - r.top)) / r.height,
        ),
        camera,
      );
      if (ray.ray.intersectPlane(surface, point)) {
        target.current = clampAirHockeyMallet(seat, { x: point.x, y: point.z });
      }
    }
    el.addEventListener("pointermove", move);
    return () => el.removeEventListener("pointermove", move);
  }, [gl, camera, active, seat, target]);
  const puck = useRef<Mesh>(null);
  const first = useRef<Group>(null);
  const second = useRef<Group>(null);
  const local = useRef(initial.mallets[seat]);
  const last = useRef({ x: 0, y: 0, vx: 0, vy: 0, at: 0, rally: -1 });
  const trail = useRef<Group>(null);

  useFrame((_, delta) => {
    const now = performance.now();
    const frame = updates?.sample(now) ?? initial;
    puck.current?.position.set(frame.puck.x, 0.01, frame.puck.y);
    const prev = last.current;
    const current = updates?.latest;
    if (current && prev.at !== current.tick) {
      const vx = current.puck.x - prev.x,
        vy = current.puck.y - prev.y;
      if (
        prev.rally === current.rally &&
        Math.hypot(vx - prev.vx, vy - prev.vy) > 0.046
      )
        sound.play(
          "bet",
          0.82,
          Math.min(1, Math.hypot(vx - prev.vx, vy - prev.vy) * 5),
        );
      if (
        prev.rally >= 0 &&
        prev.rally !== current.rally &&
        current.lastGoal !== null
      )
        sound.play(current.lastGoal === seat ? "win" : "loss");
      last.current = {
        ...current.puck,
        vx,
        vy,
        rally: current.rally,
        at: current.tick,
      };
    }
    const { vx, vy } = last.current;
    if (trail.current) {
      trail.current.position.set(frame.puck.x, 0.0036, frame.puck.y);
      trail.current.rotation.y = -Math.atan2(vy, vx);
      trail.current.scale.x = Math.min(1.5, Math.hypot(vx, vy) * 7);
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
      <group ref={trail}>
        {[1, 2, 3, 4, 5].map((i) => (
          <mesh
            key={i}
            position={[-0.029 * i, 0, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[0.041 - 0.002 * i, 28]} />
            <meshBasicMaterial
              color="#115578"
              transparent
              depthWrite={false}
              opacity={0.22 - 0.04 * i}
            />
          </mesh>
        ))}
      </group>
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
    <Canvas camera={{ near: 0.1, far: 12 }} dpr={[1, 1.5]}>
      <Camera seat={props.seat} overhead={overhead} />
      <Studio />
      <ambientLight intensity={1.0} />
      <directionalLight position={[-2, 4, 3]} intensity={1.5} />
      <AirHockeyRink />
      <Pieces {...props} />
    </Canvas>
  );
}
