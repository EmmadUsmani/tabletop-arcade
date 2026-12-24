import { useEffect, useMemo } from "react";
import {
  CylinderGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  Path,
  Shape,
  Vector2,
} from "three";
import { vinyl } from "./Pawn";
import { worlds } from "./palette";
import { type Suit, traceSuit } from "./suits";
import { SoftShadow } from "./World";

type Spot = {
  position: [number, number, number];
  size: number;
  turn?: number;
  tone?: 0 | 1 | 2;
};

function slab(shape: Shape, depth: number, bevel: number) {
  const geometry = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 4,
    curveSegments: 18,
  });
  geometry.center();
  return geometry;
}

function suitShape(suit: Suit) {
  const shape = new Shape();
  traceSuit(shape, suit);
  shape.closePath();
  return shape;
}

/** Giant card suits standing around the blackjack board. */
export function BlackjackSet({ floor }: { floor: number }) {
  const { set } = worlds.blackjack;
  const suits = useMemo(
    () => ({
      spades: slab(suitShape("spades"), 0.5, 0.09),
      hearts: slab(suitShape("hearts"), 0.5, 0.09),
      clubs: slab(suitShape("clubs"), 0.5, 0.09),
      diamonds: slab(suitShape("diamonds"), 0.5, 0.09),
    }),
    [],
  );
  useEffect(
    () => () => {
      for (const geometry of Object.values(suits)) geometry.dispose();
    },
    [suits],
  );
  const spots: (Spot & { suit: Suit })[] = [
    {
      suit: "spades",
      position: [-11.5, 0, -10],
      size: 3.1,
      turn: 0.42,
      tone: 2,
    },
    {
      suit: "hearts",
      position: [11.2, 0, -10.5],
      size: 3.3,
      turn: -0.4,
      tone: 0,
    },
    {
      suit: "diamonds",
      position: [-17.5, 0, -5],
      size: 2.7,
      turn: 0.75,
      tone: 0,
    },
    { suit: "clubs", position: [18, 0, -5.5], size: 2.8, turn: -0.8, tone: 2 },
    { suit: "clubs", position: [-5.5, 0, -17], size: 2.6, turn: 0.15, tone: 1 },
    { suit: "diamonds", position: [6, 0, -18], size: 2.9, turn: -0.2, tone: 2 },
  ];
  return (
    <>
      {spots.map(({ suit, position: [x, , z], size, turn = 0, tone = 1 }) => (
        <group
          key={`${suit}${x}`}
          position={[x, floor, z]}
          rotation={[0, turn, 0]}
        >
          <SoftShadow
            position={[0.5, 0.02, 0.4]}
            size={[size * 3, size * 1.9]}
            color="#8f1524"
            opacity={0.36}
          />
          <mesh
            geometry={suits[suit]}
            material={vinyl(set[tone], 0.6)}
            position={[0, size * 1.06, 0]}
            scale={size}
          />
        </group>
      ))}
    </>
  );
}

function trianglePath(path: Path, radius: number, corner: number) {
  const points = [90, 210, 330].map((degrees) => {
    const angle = (degrees * Math.PI) / 180;
    return new Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius);
  });
  for (const [index, point] of points.entries()) {
    const before = points.at(index - 1) ?? point;
    const after = points[(index + 1) % 3] ?? point;
    const enter = point.clone().lerp(before, corner);
    const leave = point.clone().lerp(after, corner);
    if (index === 0) path.moveTo(enter.x, enter.y);
    else path.lineTo(enter.x, enter.y);
    path.quadraticCurveTo(point.x, point.y, leave.x, leave.y);
  }
  path.closePath();
}

/** An oversized rack, balls and chalk around the pool table, in meters. */
export function PoolSet({
  floor,
  spread = 1,
}: {
  floor: number;
  spread?: number;
}) {
  const { set } = worlds.pool;
  const [rack, chalk] = useMemo(() => {
    const outer = new Shape();
    trianglePath(outer, 1, 0.24);
    const inner = new Path();
    trianglePath(inner, 0.68, 0.2);
    outer.holes.push(inner);
    const cube = new Shape();
    cube.moveTo(-0.36, -0.5);
    cube.lineTo(0.36, -0.5);
    cube.quadraticCurveTo(0.5, -0.5, 0.5, -0.36);
    cube.lineTo(0.5, 0.36);
    cube.quadraticCurveTo(0.5, 0.5, 0.36, 0.5);
    cube.lineTo(-0.36, 0.5);
    cube.quadraticCurveTo(-0.5, 0.5, -0.5, 0.36);
    cube.lineTo(-0.5, -0.36);
    cube.quadraticCurveTo(-0.5, -0.5, -0.36, -0.5);
    return [slab(outer, 0.2, 0.045), slab(cube, 0.85, 0.05)] as const;
  }, []);
  useEffect(
    () => () => {
      rack.dispose();
      chalk.dispose();
    },
    [chalk, rack],
  );
  const racks: Spot[] = [
    { position: [-2.4, 0, -3.4], size: 1.75, turn: 0.5, tone: 2 },
    { position: [4.9, 0, 2.5], size: 1.7, turn: -1.9, tone: 0 },
    { position: [5.2, 0, -3.9], size: 1.35, turn: -0.75, tone: 2 },
    { position: [-3.7, 0, 1.7], size: 1.5, turn: 1.7, tone: 2 },
  ];
  const balls: Spot[] = [
    { position: [4.7, 0, -2.1], size: 0.62, tone: 0 },
    { position: [3.4, 0, -4.2], size: 0.9, tone: 0 },
    { position: [-3.4, 0, -1.6], size: 0.7, tone: 0 },
    { position: [-0.6, 0, -4.9], size: 0.7, tone: 2 },
    { position: [5.4, 0, 0.4], size: 0.85, tone: 2 },
    { position: [-3.9, 0, 0.1], size: 0.45, tone: 0 },
    { position: [1.2, 0, 3.9], size: 0.8, tone: 0 },
    { position: [-1.6, 0, 3.6], size: 0.55, tone: 2 },
  ];
  const chalks: Spot[] = [
    { position: [1.4, 0, -4.4], size: 0.85, turn: 0.5, tone: 2 },
    { position: [3.3, 0, 3.7], size: 0.8, turn: 0.3, tone: 2 },
  ];
  const shadow = "#a55300";
  return (
    <>
      {racks.map(({ position: [x, , z], size, turn = 0, tone = 1 }) => (
        <group
          key={`${x}`}
          position={[x * spread, floor, z * spread]}
          rotation={[0, turn, 0]}
        >
          <SoftShadow
            position={[0.1, 0.006, 0.1]}
            size={[size * 2.5, size * 1.1]}
            color={shadow}
            opacity={0.38}
          />
          <mesh
            geometry={rack}
            material={vinyl(set[tone], 0.6)}
            position={[0, size * 0.72, 0]}
            scale={size}
          />
        </group>
      ))}
      {balls.map(({ position: [x, , z], size, tone = 1 }) => (
        <group key={`${x}`} position={[x * spread, floor, z * spread]}>
          <SoftShadow
            position={[size * 0.15, 0.007, size * 0.1]}
            size={[size * 2.5, size * 2.2]}
            color={shadow}
            opacity={0.45}
          />
          <mesh material={vinyl(set[tone], 0.45)} position={[0, size, 0]}>
            <sphereGeometry args={[size, 40, 28]} />
          </mesh>
          <mesh
            material={vinyl(tone === 0 ? "#ffffff" : set[0], 0.45)}
            position={[0, size, 0]}
            rotation={[1.1, 0, 0.5]}
          >
            <sphereGeometry
              args={[size * 1.006, 40, 10, 0, 2 * Math.PI, 1.2, 0.74]}
            />
          </mesh>
        </group>
      ))}
      {chalks.map(({ position: [x, , z], size, turn = 0, tone = 1 }) => (
        <group
          key={`${x}`}
          position={[x * spread, floor, z * spread]}
          rotation={[0, turn, 0]}
        >
          <SoftShadow
            position={[0.05, 0.007, 0.05]}
            size={[size * 1.9, size * 1.9]}
            color={shadow}
            opacity={0.45}
          />
          <mesh
            geometry={chalk}
            material={vinyl(set[tone], 0.7)}
            position={[0, size / 2, 0]}
            scale={size}
          />
        </group>
      ))}
    </>
  );
}

const stackProfile = [
  [0, 0],
  [0.94, 0],
  [1, 0.05],
  [1, 0.27],
  [0.94, 0.32],
  [0.72, 0.32],
  [0.68, 0.28],
  [0, 0.28],
].map(([x = 0, y = 0]) => new Vector2(x, y));

/** Towers of giant pucks and arches around the rink, in meters. */
export function AirHockeySet({
  floor,
  spread = 1,
}: {
  floor: number;
  spread?: number;
}) {
  const { set } = worlds.air_hockey;
  const [puck, arch, drum] = useMemo(() => {
    const bow = new Shape();
    bow.moveTo(-1, 0);
    bow.lineTo(-1, 1);
    bow.bezierCurveTo(-1, 2.33, 1, 2.33, 1, 1);
    bow.lineTo(1, 0);
    bow.lineTo(0.62, 0);
    bow.lineTo(0.62, 1);
    bow.bezierCurveTo(0.62, 1.82, -0.62, 1.82, -0.62, 1);
    bow.lineTo(-0.62, 0);
    bow.closePath();
    const geometry = slab(bow, 0.5, 0.04);
    geometry.computeBoundingBox();
    geometry.translate(0, -(geometry.boundingBox?.min.y ?? 0), 0);
    return [
      new LatheGeometry(stackProfile, 48),
      geometry,
      new CylinderGeometry(1, 1, 1, 48),
    ] as const;
  }, []);
  useEffect(
    () => () => {
      puck.dispose();
      arch.dispose();
      drum.dispose();
    },
    [arch, drum, puck],
  );
  const towers: (Spot & { count: number })[] = [
    { position: [-2.1, 0, -2.2], size: 0.55, count: 5, tone: 0 },
    { position: [2.3, 0, -2.7], size: 0.62, count: 7, tone: 2 },
    { position: [-2.5, 0, 1.2], size: 0.5, count: 3, tone: 2 },
    { position: [2.5, 0, 1.4], size: 0.55, count: 4, tone: 0 },
    { position: [-1.1, 0, -4], size: 0.6, count: 4, tone: 2 },
    { position: [0.9, 0, 4.1], size: 0.7, count: 4, tone: 0 },
    { position: [2.6, 0, -0.5], size: 0.38, count: 2, tone: 0 },
  ];
  const arches: Spot[] = [
    { position: [0.7, 0, -3.9], size: 0.95, turn: -0.12, tone: 0 },
    { position: [-3.3, 0, -0.6], size: 0.9, turn: 1.25, tone: 2 },
    { position: [3.6, 0, 0.6], size: 0.95, turn: -1.4, tone: 2 },
    { position: [-1.2, 0, 4], size: 0.95, turn: 0.2, tone: 2 },
  ];
  const shadow = "#26108f";
  return (
    <>
      {towers.map(({ position: [x, , z], size, count, tone = 1 }) => (
        <group key={`${x}`} position={[x * spread, floor, z * spread]}>
          <SoftShadow
            position={[size * 0.2, 0.005, size * 0.15]}
            size={[size * 3, size * 2.8]}
            color={shadow}
            opacity={0.5}
          />
          {Array.from({ length: count }, (_, layer) => layer).map((layer) => (
            <mesh
              key={layer}
              geometry={puck}
              material={vinyl(set[layer % 2 ? 1 : tone], 0.5)}
              position={[
                Math.sin(layer * 2.1) * size * 0.06,
                layer * size * 0.325,
                Math.cos(layer * 1.7) * size * 0.06,
              ]}
              scale={size}
            />
          ))}
        </group>
      ))}
      {arches.map(({ position: [x, , z], size, turn = 0, tone = 1 }) => (
        <group
          key={`${x}`}
          position={[x * spread, floor, z * spread]}
          rotation={[0, turn, 0]}
        >
          <SoftShadow
            position={[0, 0.005, 0]}
            size={[size * 2.8, size * 1.2]}
            color={shadow}
            opacity={0.45}
          />
          <mesh geometry={arch} material={vinyl(set[tone], 0.6)} scale={size} />
        </group>
      ))}
    </>
  );
}
