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
      <meshStandardMaterial color="#172339" roughness={0.38} />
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
      <mesh position={[0.004, 0.0037, 0.004]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[malletRadius * 1.06, 48]} />
        <meshBasicMaterial color="#321609" transparent opacity={0.38} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation-x={-Math.PI / 2}>
        <torusGeometry args={[malletRadius * 0.88, 0.009, 10, 48]} />
        <meshStandardMaterial color={color} roughness={0.16} />
      </mesh>
      <mesh position={[0, 0.054, 0]} scale={[1, 0.5, 1]}>
        <sphereGeometry args={[0.048, 32, 16]} />
        <meshStandardMaterial color={color} roughness={0.15} />
      </mesh>
      <mesh position={[0, 0.012, 0]}>
        <cylinderGeometry
          args={[malletRadius * 0.96, malletRadius, 0.02, 48]}
        />
        <meshStandardMaterial color={color} roughness={0.18} />
      </mesh>
      <mesh position={[0, 0.036, 0]}>
        <cylinderGeometry
          args={[malletRadius * 0.52, malletRadius * 0.42, 0.045, 40]}
        />
        <meshStandardMaterial color={color} roughness={0.16} />
      </mesh>
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[malletRadius * 0.33, malletRadius * 0.39, 40]} />
        <meshBasicMaterial color={seat === 0 ? "#a24c38" : "#217383"} />
      </mesh>
    </group>
  );
}
