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
  Vector2 as ScreenPoint,
  Vector3,
} from "three";
import { AirHockeyMallet, AirHockeyPuck } from "./AirHockeyPieces";
import { AirHockeyRink } from "./AirHockeyRink";
import { positionAirHockeyCamera } from "./airHockeyCamera";
import type { AirHockeyUpdates } from "./airHockeyUpdates";
import { splash } from "./Lake";
import { Reflections } from "./Reflections";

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
  const travel = useRef({ dx: 0, dy: 0, last: 0 });
  const screenPoint = useRef(new Vector3());
  const first = useRef<Group>(null);
  const second = useRef<Group>(null);
  const local = useRef(initial.mallets[seat]);
  const { gl, camera } = useThree();
  useLayoutEffect(() => {
    if (!active) return;
    const surface = gl.domElement,
      ray = new Raycaster(),
      plane = new Plane(new Vector3(0, 1, 0), 0),
      point = new Vector3();
    function track(event: PointerEvent) {
      if (
        event.pointerType !== "mouse" ||
        document.pointerLockElement ||
        event.buttons > 1
      )
        return;
      const rect = surface.getBoundingClientRect();
      ray.setFromCamera(
        new ScreenPoint(
          (2 * (event.clientX - rect.left)) / rect.width - 1,
          1 - (2 * (event.clientY - rect.top)) / rect.height,
        ),
        camera,
      );
      if (ray.ray.intersectPlane(plane, point))
        target.current = clampAirHockeyMallet(seat, { x: point.x, y: point.z });
    }
    surface.addEventListener("pointermove", track);
    return () => surface.removeEventListener("pointermove", track);
  }, [seat, target, active, camera, gl]);

  useFrame((_, delta) => {
    const now = performance.now();
    const frame = updates?.sample(now) ?? initial;
    if (puck.current) {
      const deltaX = frame.puck.x - puck.current.position.x,
        deltaY = frame.puck.y - puck.current.position.z;
      const speed = Math.hypot(deltaX, deltaY);
      const prev = travel.current;
      if (
        active &&
        speed > 0.002 &&
        speed < 0.16 &&
        now - prev.last > 140 &&
        deltaX * prev.dx + deltaY * prev.dy < -0.000003
      ) {
        const point = screenPoint.current
          .copy(puck.current.position)
          .project(camera);
        const rect = gl.domElement.getBoundingClientRect();
        splash(
          (1 + point.x) / 2,
          (rect.top + ((1 - point.y) * rect.height) / 2) / innerHeight,
          0.48,
        );
        prev.last = now;
      }
      if (speed > 0.0001) {
        prev.dx = deltaX;
        prev.dy = deltaY;
      }
      puck.current.position.set(frame.puck.x, 0.01, frame.puck.y);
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
    <Canvas camera={{ near: 0.1, far: 12 }} dpr={[1, 1.25]}>
      <Camera seat={props.seat} overhead={overhead} />
      <Reflections scale={0.55} />
      <ambientLight intensity={0.42} />
      <directionalLight position={[-2, 4, 3]} intensity={1.5} />
      <AirHockeyRink />
      <Pieces {...props} />
    </Canvas>
  );
}
