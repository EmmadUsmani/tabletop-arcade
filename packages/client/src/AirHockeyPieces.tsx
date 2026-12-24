import {
  type AirHockeySeat,
  airHockeyTable,
  type Vector2,
} from "@tabletop-arcade/shared";
import type { Ref } from "react";
import {
  type Group,
  LatheGeometry,
  type Mesh,
  Vector2 as ProfilePoint,
  TorusGeometry,
} from "three";
import { seatColors } from "./AirHockeyRink";
import { vinyl } from "./design/Pawn";

const { malletRadius, puckRadius } = airHockeyTable;

const lathe = (points: readonly (readonly [number, number])[], size: number) =>
  new LatheGeometry(
    points.map(([x, y]) => new ProfilePoint(x * size, y * size)),
    52,
  );
const shell = lathe(
  [
    [0, 0.05],
    [0.93, 0.05],
    [1, 0.11],
    [1, 0.26],
    [0.95, 0.34],
    [0.84, 0.38],
    [0.68, 0.33],
    [0.5, 0.31],
    [0.36, 0.4],
    [0.31, 0.56],
    [0.33, 0.72],
    [0.42, 0.86],
    [0.45, 1],
    [0.4, 1.13],
    [0.25, 1.21],
    [0, 1.24],
  ],
  malletRadius,
);
const pad = lathe(
  [
    [0, 0],
    [0.9, 0],
    [0.95, 0.03],
    [0.95, 0.09],
    [0, 0.09],
  ],
  malletRadius,
);
const puckBody = lathe(
  [
    [0, -0.17],
    [0.92, -0.17],
    [1, -0.09],
    [1, 0.09],
    [0.92, 0.17],
    [0, 0.17],
  ],
  puckRadius,
);
const puckRing = new TorusGeometry(
  puckRadius * 0.6,
  puckRadius * 0.085,
  10,
  40,
);

export function AirHockeyPuck({
  position,
  meshRef,
}: {
  position: Vector2;
  meshRef?: Ref<Mesh>;
}) {
  return (
    <mesh
      ref={meshRef}
      geometry={puckBody}
      material={vinyl("#1f1140", 0.22)}
      position={[position.x, 0.01, position.y]}
      castShadow
    >
      <mesh
        geometry={puckRing}
        material={vinyl("#ffd23f", 0.35)}
        position={[0, puckRadius * 0.16, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      />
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
  return (
    <group ref={groupRef} position={[position.x, 0, position.y]}>
      <mesh geometry={pad} material={vinyl("#ffffff", 0.7)} castShadow />
      <mesh
        geometry={shell}
        material={vinyl(seatColors[seat], 0.24)}
        castShadow
      />
    </group>
  );
}
