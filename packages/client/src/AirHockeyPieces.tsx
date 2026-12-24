import {
  type AirHockeySeat,
  airHockeyTable,
  type Vector2,
} from "@tabletop-arcade/shared";
import type { Ref } from "react";
import type { Group, Mesh } from "three";
import { seatColors } from "./AirHockeyRink";
import { Contact } from "./Studio";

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
      <meshStandardMaterial color="#111321" roughness={0.23} />
      <group position={[0, -0.006, 0]}>
        <Contact radius={puckRadius} />
      </group>
      <mesh position={[0, 0.0073, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[puckRadius * 0.7, puckRadius * 0.79, 48]} />
        <meshBasicMaterial color="#e0ff54" />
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
      <group position={[0, 0.004, 0]}>
        <Contact radius={malletRadius} />
      </group>
      <mesh position={[0, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[malletRadius * 0.89, 0.006, 12, 64]} />
        <meshStandardMaterial
          color={color}
          envMapIntensity={6}
          roughness={0.17}
        />
      </mesh>
      <mesh position={[0, 0.012, 0]}>
        <cylinderGeometry
          args={[malletRadius * 0.96, malletRadius, 0.02, 48]}
        />
        <meshStandardMaterial
          color={color}
          roughness={0.21}
          envMapIntensity={5}
        />
      </mesh>
      <mesh position={[0, 0.045, 0]}>
        <cylinderGeometry
          args={[malletRadius * 0.39, malletRadius * 0.48, 0.056, 40]}
        />
        <meshStandardMaterial
          color={color}
          roughness={0.2}
          envMapIntensity={5}
        />
      </mesh>
      <mesh position={[0, 0.073, 0]} scale={[1, 0.62, 1]}>
        <sphereGeometry args={[malletRadius * 0.39, 48, 24]} />
        <meshStandardMaterial
          color={color}
          roughness={0.17}
          envMapIntensity={6}
        />
      </mesh>
      <mesh position={[0, 0.023, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[malletRadius * 0.33, malletRadius * 0.39, 40]} />
        <meshBasicMaterial color={seat === 0 ? "#a24c38" : "#217383"} />
      </mesh>
    </group>
  );
}
