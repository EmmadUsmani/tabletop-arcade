import {
  type AirHockeySeat,
  airHockeyTable,
  type Vector2,
} from "@tabletop-arcade/shared";
import type { Ref } from "react";
import type { Group, Mesh } from "three";
import { seatColors } from "./AirHockeyRink";
import { Shadow } from "./Reflections";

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
      <group position={[0, -0.01, 0]}>
        <Shadow radius={puckRadius} />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0072, 0]}>
        <ringGeometry args={[puckRadius * 0.74, puckRadius * 0.82, 48]} />
        <meshBasicMaterial color="#ffc24f" />
      </mesh>
      <cylinderGeometry args={[puckRadius, puckRadius, 0.014, 40]} />
      <meshStandardMaterial color="#172339" roughness={0.16} />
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
      <Shadow radius={malletRadius} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.023, 0]}>
        <torusGeometry args={[malletRadius * 0.78, 0.0035, 10, 48]} />
        <meshStandardMaterial color={color} roughness={0.18} />
      </mesh>
      <mesh position={[0, 0.049, 0]} scale={[1, 0.55, 1]}>
        <sphereGeometry args={[malletRadius * 0.54, 40, 20]} />
        <meshStandardMaterial color={color} roughness={0.16} />
      </mesh>
      <mesh position={[0, 0.012, 0]}>
        <cylinderGeometry
          args={[malletRadius * 0.96, malletRadius, 0.02, 48]}
        />
        <meshStandardMaterial color={color} roughness={0.19} />
      </mesh>
      <mesh position={[0, 0.031, 0]}>
        <cylinderGeometry
          args={[malletRadius * 0.52, malletRadius * 0.42, 0.035, 40]}
        />
        <meshStandardMaterial color={color} roughness={0.21} />
      </mesh>
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[malletRadius * 0.33, malletRadius * 0.39, 40]} />
        <meshBasicMaterial color={seat === 0 ? "#a24c38" : "#217383"} />
      </mesh>
    </group>
  );
}
