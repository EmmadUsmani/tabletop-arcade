import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  type AirHockeySeat,
  airHockeyPushSteps,
  airHockeyPushTarget,
  airHockeyStepMs,
  airHockeyTable,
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
import { Club } from "./Club";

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
      positionAirHockeyCamera(
        camera,
        seat,
        aspect,
        flight.current.position,
        true,
      );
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
    positionAirHockeyCamera(camera, seat, aspect, current.position, true);
  });
  return null;
}

// Raycast with the actual moving camera so the mouse stays aligned during V flights.
function TrackPointer({
  seat,
  target,
}: {
  seat: AirHockeySeat;
  target: RefObject<Vector2 | undefined>;
}) {
  const { gl, camera } = useThree();
  useLayoutEffect(() => {
    const canvas = gl.domElement;
    const plane = new Plane(new Vector3(0, 1, 0), 0);
    const ray = new Raycaster();
    const point = new Vector3();
    const screen = new ScreenPoint();
    function track(event: PointerEvent) {
      if (document.pointerLockElement || event.pointerType !== "mouse") return;
      const bounds = canvas.getBoundingClientRect();
      if (bounds.width < bounds.height) return;
      screen.set(
        (2 * (event.clientX - bounds.left)) / bounds.width - 1,
        1 - (2 * (event.clientY - bounds.top)) / bounds.height,
      );
      ray.setFromCamera(screen, camera);
      if (!ray.ray.intersectPlane(plane, point)) return;
      if (
        Math.abs(point.x) > airHockeyTable.width / 2 + 0.08 ||
        Math.abs(point.z) > airHockeyTable.length / 2 + 0.08
      )
        return;
      target.current = clampAirHockeyMallet(seat, { x: point.x, y: point.z });
    }
    canvas.addEventListener("pointermove", track);
    return () => canvas.removeEventListener("pointermove", track);
  }, [camera, gl, seat, target]);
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
  const first = useRef<Group>(null);
  const second = useRef<Group>(null);
  const local = useRef(initial.mallets[seat]);

  useFrame((_, delta) => {
    const now = performance.now();
    const frame = updates?.sample(now) ?? initial;
    puck.current?.position.set(frame.puck.x, 0.01, frame.puck.y);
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
  pointerAim,
  ...props
}: Parameters<typeof Pieces>[0] & { overhead: boolean; pointerAim: boolean }) {
  return (
    <Canvas shadows="percentage" camera={{ near: 0.1, far: 12 }} dpr={[1, 1.5]}>
      <Camera seat={props.seat} overhead={overhead} />
      {pointerAim && props.active && (
        <TrackPointer seat={props.seat} target={props.target} />
      )}
      <Club intensity={0.31} />
      <ambientLight intensity={0.76} />
      <directionalLight
        castShadow
        position={[-2, 4, 2]}
        color="#d9efff"
        intensity={1.9}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-1.6}
        shadow-camera-right={1.6}
        shadow-camera-top={1.6}
        shadow-camera-bottom={-1.6}
        shadow-camera-far={10}
        shadow-radius={4}
        shadow-bias={-0.0001}
      />
      <pointLight
        position={[-0.2, 0.5, -0.95]}
        color="#4297ff"
        intensity={0.55}
      />
      <pointLight
        position={[-0.2, 0.5, 0.95]}
        color="#ff5342"
        intensity={0.36}
      />
      <AirHockeyRink />
      <Pieces {...props} />
    </Canvas>
  );
}
