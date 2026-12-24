import {
  type AirHockeySeat,
  airHockeyTable,
  type Vector2,
} from "@tabletop-arcade/shared";
import type { Ref } from "react";
import type { Group, Mesh } from "three";
import { seatColors } from "./AirHockeyRink";
import { Shade } from "./Light";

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
      <meshStandardMaterial color="#172339" roughness={0.23} />
      <Shade w={puckRadius * 3} d={puckRadius * 3} y={-0.007} />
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
      <Shade w={malletRadius * 2.94} d={malletRadius * 2.94} y={0.0021} />
      <mesh position={[0, 0.021, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[malletRadius * 0.91, 0.005, 12, 56]} />
        <meshStandardMaterial color={color} roughness={0.16} />
      </mesh>
      <mesh position={[0, 0.047, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[malletRadius * 0.47, 0.006, 12, 56]} />
        <meshStandardMaterial color={color} roughness={0.19} />
      </mesh>
      <mesh position={[0, 0.012, 0]}>
        <cylinderGeometry
          args={[malletRadius * 0.96, malletRadius, 0.02, 48]}
        />
        <meshStandardMaterial color={color} roughness={0.18} />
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
