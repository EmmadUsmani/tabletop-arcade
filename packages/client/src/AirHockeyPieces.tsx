import {
  type AirHockeySeat,
  airHockeyTable,
  type Vector2,
} from "@tabletop-arcade/shared";
import type { Ref } from "react";
import type { Group, Mesh } from "three";
import { seatColors } from "./AirHockeyRink";

const { malletRadius, puckRadius } = airHockeyTable;

export function AirHockeyPuck({
  position,
  meshRef,
}: {
  position: Vector2;
  meshRef?: Ref<Mesh>;
}) {
  return (
    <mesh ref={meshRef} position={[position.x, 0.01, position.y]}>
      <cylinderGeometry args={[puckRadius, puckRadius, 0.014, 40]} />
      <meshStandardMaterial color="#2a1335" roughness={0.28} />
      <mesh position={[0, 0.0075, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.023, 0.031, 40]} />
        <meshBasicMaterial color="#ffd548" />
      </mesh>
    </mesh>
  );
}

export function AirHockeyMallet({
  position,
  seat,
  groupRef,
}: {
  position: Vector2;
  seat: AirHockeySeat;
  groupRef?: Ref<Group>;
}) {
  const color = seatColors[seat];
  return (
    <group ref={groupRef} position={[position.x, 0, position.y]}>
      <mesh position={[0, 0.012, 0]}>
        <cylinderGeometry
          args={[malletRadius * 0.96, malletRadius, 0.02, 48]}
        />
        <meshStandardMaterial color={color} roughness={0.46} />
      </mesh>
      <mesh position={[0, 0.021, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[malletRadius * 0.76, 0.006, 8, 40]} />
        <meshBasicMaterial color="#fff1bf" />
      </mesh>
      <mesh position={[0, 0.055, 0]} scale={[1, 0.48, 1]}>
        <sphereGeometry args={[0.049, 24, 16]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, 0.031, 0]}>
        <cylinderGeometry
          args={[malletRadius * 0.52, malletRadius * 0.42, 0.035, 40]}
        />
        <meshStandardMaterial color={color} roughness={0.42} />
      </mesh>
      <mesh position={[0, 0.077, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[malletRadius * 0.33, malletRadius * 0.39, 40]} />
        <meshBasicMaterial color={"#ffebbe"} />
      </mesh>
    </group>
  );
}
