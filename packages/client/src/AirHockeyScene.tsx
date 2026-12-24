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
  Color,
  type Group,
  type InstancedMesh,
  MathUtils,
  type Mesh,
  Object3D,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Vector2 as ScreenPoint,
  Vector3,
} from "three";
import { AirHockeyMallet, AirHockeyPuck } from "./AirHockeyPieces";
import { AirHockeyRink } from "./AirHockeyRink";

import { positionAirHockeyCamera } from "./airHockeyCamera";
import { Court } from "./Courts";

function GoalBurst({ updates }: { updates: AirHockeyUpdates | null }) {
  const group = useRef<InstancedMesh>(null);
  const particle = useRef(new Object3D());
  const rally = useRef(updates?.latest.rally);
  const birth = useRef(-10);
  useFrame(({ clock }) => {
    const mesh = group.current;
    const frame = updates?.latest;
    if (!mesh || !frame) return;
    if (frame.rally !== rally.current) {
      rally.current = frame.rally;
      if (
        frame.lastGoal !== null &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        birth.current = clock.elapsedTime;
        mesh.position.z = frame.lastGoal === 0 ? -1 : 1;
        for (let i = 0; i < 66; i++)
          mesh.setColorAt(
            i,
            new Color(
              i % 2 ? "#ffbf27" : frame.lastGoal === 0 ? "#fa4148" : "#009fff",
            ),
          );
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
    const t = clock.elapsedTime - birth.current;
    mesh.visible = t < 1.12;
    if (!mesh.visible) return;
    const o = particle.current;
    for (let i = 0; i < 66; i++) {
      const a = i * 2.39996;
      const y =
        0.03 + (1.03 + 0.87 * Math.abs(Math.sin(i * 69))) * t - 1.9 * t * t;
      o.position.set(
        Math.cos(a) * (0.07 + t * 0.75),
        y,
        Math.sin(a) * t * 0.31,
      );
      o.rotation.set(t * 11 + i, a, t * 17);
      o.scale.setScalar(y > 0 ? 1 : 0);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={group}
      args={[undefined, undefined, 66]}
      frustumCulled={false}
    >
      <boxGeometry args={[0.018, 0.006, 0.043]} />
      <meshBasicMaterial />
    </instancedMesh>
  );
}
function Tracker({
  seat,
  target,
  active,
}: Pick<Parameters<typeof Pieces>[0], "seat" | "target" | "active">) {
  const { gl, camera } = useThree();
  useLayoutEffect(() => {
    if (!active) return;
    const canvas = gl.domElement;
    const ray = new Raycaster(),
      plane = new Plane(new Vector3(0, 1, 0)),
      point = new Vector3();
    function move(e: PointerEvent) {
      if (e.pointerType !== "mouse" || document.pointerLockElement) return;
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new ScreenPoint(
          (2 * (e.clientX - r.left)) / r.width - 1,
          1 - (2 * (e.clientY - r.top)) / r.height,
        ),
        camera,
      );
      if (ray.ray.intersectPlane(plane, point))
        target.current = clampAirHockeyMallet(seat, { x: point.x, y: point.z });
    }
    canvas.addEventListener("pointermove", move);
    return () => canvas.removeEventListener("pointermove", move);
  }, [gl, camera, seat, target, active]);
  return null;
}

import type { AirHockeyUpdates } from "./airHockeyUpdates";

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
  const first = useRef<Group>(null);
  const second = useRef<Group>(null);
  const tail = useRef<(Mesh | null)[]>([]);
  const lastFrame = useRef(-1);
  const local = useRef(initial.mallets[seat]);

  useFrame((_, delta) => {
    const now = performance.now();
    const frame = updates?.sample(now) ?? initial;
    const trail = tail.current;
    for (let i = trail.length - 1; i >= 0; i--) {
      const segment = trail[i];
      const prev = i === 0 ? puck.current : trail[i - 1];
      if (!segment || !prev) continue;
      if ((updates?.latest.rally ?? 0) !== lastFrame.current)
        segment.position.set(frame.puck.x, 0.004, frame.puck.y);
      else segment.position.lerp(prev.position, 1 - Math.exp(-delta * 83));
      segment.position.y = 0.0038;
    }
    lastFrame.current = updates?.latest.rally ?? 0;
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
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            tail.current[i - 1] = m;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <circleGeometry args={[0.039 - i * 0.004, 24]} />
          <meshBasicMaterial
            transparent
            opacity={0.44 - i * 0.053}
            depthWrite={false}
            color="#ff7020"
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
    <Canvas camera={{ near: 0.1, far: 30 }} dpr={[1, 1.5]}>
      <Camera seat={props.seat} overhead={overhead} />
      <hemisphereLight args={["#fffaff", "#edacd5", 1.61]} />
      <directionalLight position={[-2, 4, 3]} intensity={1.6} />
      <group rotation={[0, props.seat === 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
        <Court hockey />
      </group>
      <AirHockeyRink />
      <GoalBurst updates={props.updates} />
      <Tracker {...props} />
      <Pieces {...props} />
    </Canvas>
  );
}
