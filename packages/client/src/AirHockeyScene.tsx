import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  type AirHockeySeat,
  airHockeyPushSteps,
  airHockeyPushTarget,
  airHockeyStepMs,
  airHockeyTable,
  createAirHockey,
  moveAirHockeyMallet,
  type Vector2,
} from "@tabletop-arcade/shared";
import { type RefObject, useLayoutEffect, useRef } from "react";
import { type Group, MathUtils, type Mesh, PerspectiveCamera } from "three";
import type { AirHockeyUpdates } from "./airHockeyUpdates";

const { width, length, goalWidth, malletRadius, puckRadius } = airHockeyTable;
const halfWidth = width / 2;
const halfLength = length / 2;
const railWidth = 0.028;
const seatColors = ["#ff9966", "#65e4eb"] as const;
const initial = createAirHockey();

function Camera({ seat }: { seat: AirHockeySeat }) {
  const { camera, size, invalidate } = useThree();
  useLayoutEffect(() => {
    if (
      !(camera instanceof PerspectiveCamera) ||
      size.width === 0 ||
      size.height === 0
    )
      return;
    const side = seat === 0 ? 1 : -1;
    const aspect = size.width / size.height;
    const portrait = aspect < 1;
    camera.position.set(
      0,
      portrait ? 1.28 : 0.92,
      side * (halfLength + (portrait ? 0.68 : 0.92)),
    );
    camera.lookAt(0, 0, side * 0.35);
    // Keep the near corners inside the viewport when horizontal space is limited.
    const halfFov = Math.max(
      portrait ? 0.46 : 0.35,
      (portrait ? 0.52 : 0.57) / aspect,
    );
    camera.fov = MathUtils.radToDeg(2 * Math.atan(halfFov));
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, invalidate, seat, size.width, size.height]);
  return null;
}

function Rink() {
  const endRail = (width - goalWidth) / 2 + railWidth;
  return (
    <>
      <mesh position={[0, -0.055, 0]}>
        <boxGeometry
          args={[width + 2 * railWidth, 0.109, length + 2 * railWidth]}
        />
        <meshStandardMaterial color="#132b46" />
      </mesh>
      <mesh position={[0, -0.113, 0]}>
        <boxGeometry args={[width + railWidth, 0.012, length + railWidth]} />
        <meshStandardMaterial color="#081524" />
      </mesh>
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial color="#e3eff5" roughness={0.76} />
      </mesh>
      <mesh position={[0, 0.002, 0]}>
        <boxGeometry args={[width, 0.001, 0.007]} />
        <meshBasicMaterial color="#518cac" />
      </mesh>
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.16, 0.166, 64]} />
        <meshBasicMaterial color="#518cac" />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * (halfWidth + railWidth / 2), 0.013, 0]}>
            <boxGeometry args={[railWidth, 0.04, length + 2 * railWidth]} />
            <meshStandardMaterial color="#2a4d6d" metalness={0.28} />
          </mesh>
          {[-1, 1].map((edge) => (
            <mesh
              key={edge}
              position={[
                (edge * (goalWidth + endRail)) / 2,
                0.013,
                side * (halfLength + railWidth / 2),
              ]}
            >
              <boxGeometry args={[endRail, 0.04, railWidth]} />
              <meshStandardMaterial color="#2a4d6d" metalness={0.28} />
            </mesh>
          ))}
          <mesh position={[0, 0.003, side * (halfLength + railWidth / 2)]}>
            <boxGeometry args={[goalWidth, 0.005, railWidth]} />
            <meshBasicMaterial color="#071625" />
          </mesh>
          <mesh position={[0, 0.006, side * (halfLength + railWidth)]}>
            <boxGeometry args={[goalWidth, 0.004, 0.008]} />
            <meshBasicMaterial color={seatColors[side === 1 ? 0 : 1]} />
          </mesh>
          <mesh
            position={[0, 0.003, side * halfLength]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <circleGeometry
              args={[goalWidth * 0.61, 48, side === 1 ? 0 : Math.PI, Math.PI]}
            />
            <meshBasicMaterial color={side === 1 ? "#f3d5c5" : "#b7e4ed"} />
          </mesh>
        </group>
      ))}
    </>
  );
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
      <mesh ref={puck} position={[0, 0.01, 0]}>
        <cylinderGeometry args={[puckRadius, puckRadius, 0.014, 40]} />
        <meshStandardMaterial color="#172339" roughness={0.38} />
      </mesh>
      {seatColors.map((color, index) => (
        <group key={color} ref={index === 0 ? first : second}>
          <mesh position={[0, 0.012, 0]}>
            <cylinderGeometry
              args={[malletRadius * 0.96, malletRadius, 0.02, 48]}
            />
            <meshStandardMaterial color={color} roughness={0.46} />
          </mesh>
          <mesh position={[0, 0.031, 0]}>
            <cylinderGeometry
              args={[malletRadius * 0.52, malletRadius * 0.42, 0.035, 40]}
            />
            <meshStandardMaterial color={color} roughness={0.42} />
          </mesh>
          <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry
              args={[malletRadius * 0.33, malletRadius * 0.39, 40]}
            />
            <meshBasicMaterial color={index === 0 ? "#a24c38" : "#217383"} />
          </mesh>
        </group>
      ))}
    </>
  );
}

export default function AirHockeyScene(props: Parameters<typeof Pieces>[0]) {
  return (
    <Canvas camera={{ near: 0.1, far: 12 }} dpr={[1, 1.5]}>
      <Camera seat={props.seat} />
      <ambientLight intensity={1.5} />
      <directionalLight position={[-2, 4, 3]} intensity={2} />
      <Rink />
      <Pieces {...props} />
    </Canvas>
  );
}
