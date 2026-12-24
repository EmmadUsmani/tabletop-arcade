import {
  type AirHockeySeat,
  airHockeyTable,
  type Vector2,
} from "@tabletop-arcade/shared";
import type { Ref } from "react";
import type { Group, Mesh } from "three";
import { seatColors } from "./AirHockeyRink";
import { contact } from "./Materials";

const smudge = contact();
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
      <meshStandardMaterial color="#172339" roughness={0.21} />
      <mesh position={[0, -0.0075, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[puckRadius * 3, puckRadius * 3]} />
        <meshBasicMaterial map={smudge} transparent depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.0072, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[puckRadius * 0.68, puckRadius * 0.76, 48]} />
        <meshBasicMaterial color="#f6cd64" />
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
      <mesh position={[0.004, 0.0026, 0.008]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[malletRadius * 3.15, malletRadius * 3.15]} />
        <meshBasicMaterial map={smudge} transparent depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[malletRadius * 0.91, 0.008, 12, 48]} />
        <meshStandardMaterial color={color} roughness={0.17} />
      </mesh>
      <mesh position={[0, 0.012, 0]}>
        <cylinderGeometry
          args={[malletRadius * 0.96, malletRadius, 0.02, 48]}
        />
        <meshStandardMaterial color={color} roughness={0.24} />
      </mesh>
      <mesh position={[0, 0.042, 0]}>
        <cylinderGeometry
          args={[malletRadius * 0.52, malletRadius * 0.42, 0.052, 40]}
        />
        <meshStandardMaterial color={color} roughness={0.17} />
      </mesh>
      <mesh position={[0, 0.069, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[malletRadius * 0.33, malletRadius * 0.39, 40]} />
        <meshBasicMaterial color={seat === 0 ? "#a24c38" : "#217383"} />
      </mesh>
    </group>
  );
}
