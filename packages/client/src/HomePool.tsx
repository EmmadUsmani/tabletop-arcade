import { useFrame, useThree } from "@react-three/fiber";
import {
  type PoolBall,
  type PoolVector,
  poolIdentityOrientation,
  poolStepSeconds,
  poolTable,
  stepPoolPhysics,
  strikePoolCueBall,
} from "@tabletop-arcade/shared";
import { type RefObject, useLayoutEffect, useRef } from "react";
import type { Group } from "three";
import { type Hat, Pawn } from "./design/Pawn";
import { PoolSet } from "./design/SetPieces";
import { trackHomePointer } from "./homePlaygroundPointer";
import {
  homeCueSpot,
  homePoolDrop,
  homePoolRack,
  poolBallMoves,
  respotHomeCue,
} from "./homePoolMotion";
import { homeTableStations } from "./homeTableFlight";
import { dragVelocity, stopped, type TablePoint } from "./homeTableMotion";
import { PoolBallModel, PoolCueModel } from "./PoolPieces";
import { cuePullback } from "./PoolPointer";
import PoolTable, { PoolLight, poolFloor } from "./PoolTable";

const { ballRadius, length, width } = poolTable;
const neutral = { x: 0, y: 0 };
const breakDirection = { x: 1, y: 0 };

type Gesture =
  | { kind: "cue"; start: PoolVector }
  | {
      kind: "ball";
      number: number;
      offset: PoolVector;
      velocity: TablePoint;
      lastMove: number;
    };

function ballAt(balls: readonly PoolBall[], point: PoolVector) {
  return balls.find(
    (ball) =>
      Math.hypot(ball.position.x - point.x, ball.position.y - point.y) <
      ballRadius * 1.32,
  );
}

const homeStanding: readonly {
  at: readonly [number, number];
  color: string;
  hat: Hat;
  hatColor: string;
}[] = [
  { at: [1.78, -0.3], color: "#8f6bff", hat: "party", hatColor: "#ffffff" },
  { at: [-1.8, -0.15], color: "#ff8ac4", hat: "phones", hatColor: "#1f1140" },
  { at: [1.98, 0.72], color: "#2f95ff", hat: "bobble", hatColor: "#ffffff" },
  { at: [-2.02, 0.8], color: "#ffffff", hat: "bow", hatColor: "#1f1140" },
  { at: [0.95, -1.2], color: "#1f1140", hat: "band", hatColor: "#ffd23f" },
];

export function HomePool({
  guests = 2,
  interactive,
  action,
  onDraw,
}: {
  guests?: number;
  interactive: boolean;
  action: RefObject<(() => void) | null>;
  onDraw?: () => void;
}) {
  const { camera, gl, invalidate } = useThree();
  const table = useRef<Group>(null);
  const cue = useRef<Group>(null);
  const shaft = useRef<Group>(null);
  const groups = useRef<(Group | null)[]>([]);
  const spheres = useRef<(Group | null)[]>([]);
  const balls = useRef<readonly PoolBall[]>(homePoolRack);
  const aim = useRef(breakDirection);
  const power = useRef(0);
  const gesture = useRef<Gesture>(undefined);
  const remainder = useRef(0);

  useLayoutEffect(() => {
    const surface = table.current;
    if (!interactive || !surface) return;
    const canvas = gl.domElement;

    function shoot(strength: number) {
      power.current = 0;
      const white = balls.current.find(({ number }) => number === 0);
      if (white && !poolBallMoves(white) && strength > 0) {
        const shot = {
          direction: aim.current,
          power: strength,
          tipOffset: neutral,
        };
        balls.current = balls.current.map((ball) =>
          ball === white ? strikePoolCueBall(white, shot) : ball,
        );
      }
      invalidate();
    }

    action.current = () => {
      if (!gesture.current) shoot(0.48);
    };

    const untrack = trackHomePointer(canvas, camera, surface, ballRadius, {
      start({ x, z }, event) {
        const point = { x, y: -z };
        const ball = ballAt(balls.current, point);
        if (ball) {
          gesture.current = {
            kind: "ball",
            number: ball.number,
            offset: { x: ball.position.x - x, y: ball.position.y + z },
            velocity: stopped,
            lastMove: event.timeStamp,
          };
        } else {
          const white = balls.current.find(({ number }) => number === 0);
          if (!white || poolBallMoves(white)) return false;
          const dx = x - white.position.x;
          const dy = -z - white.position.y;
          const along = dx * aim.current.x + dy * aim.current.y;
          const fromCue = Math.abs(dx * aim.current.y - dy * aim.current.x);
          const onCue = along < 0 && along > -1.05 && fromCue < 0.035;
          const onFelt = x >= 0 && x <= length && z >= -width && z <= 0;
          if (!onCue && !onFelt) return false;
          gesture.current = { kind: "cue", start: point };
        }
        canvas.style.cursor = "grabbing";
        invalidate();
        return true;
      },
      move({ x, z }, event, dragging) {
        const current = gesture.current;
        if (!dragging || !current) {
          canvas.style.cursor = ballAt(balls.current, { x, y: -z })
            ? "grab"
            : "";
          return;
        }
        if (current.kind === "cue") {
          const dx = current.start.x - x;
          const dy = current.start.y + z;
          const distance = Math.hypot(dx, dy);
          power.current = distance < 0.025 ? 0 : Math.min(1, distance / 0.46);
          if (power.current > 0)
            aim.current = { x: dx / distance, y: dy / distance };
        } else {
          const ball = balls.current.find(
            ({ number }) => number === current.number,
          );
          if (!ball) return;
          const position = homePoolDrop(balls.current, ball.number, {
            x: x + current.offset.x,
            y: -z + current.offset.y,
          });
          if (!position) {
            current.velocity = stopped;
            return;
          }
          current.velocity = dragVelocity(
            { x: ball.position.x, z: ball.position.y },
            { x: position.x, z: position.y },
            (event.timeStamp - current.lastMove) / 1000,
          );
          current.lastMove = event.timeStamp;
          balls.current = balls.current.map((candidate) =>
            candidate === ball
              ? {
                  ...candidate,
                  position,
                  velocity: neutral,
                  spin: { ...neutral, z: 0 },
                }
              : candidate,
          );
        }
        invalidate();
      },
      finish(released, event) {
        const current = gesture.current;
        gesture.current = undefined;
        canvas.style.cursor = "";
        if (current?.kind === "cue") {
          shoot(released ? power.current : 0);
        } else if (
          released &&
          current &&
          event.timeStamp - current.lastMove < 100
        ) {
          const { x, z } = current.velocity;
          balls.current = balls.current.map((ball) =>
            ball.number === current.number
              ? { ...ball, velocity: { x: x * 0.42, y: z * 0.42 } }
              : ball,
          );
        }
        invalidate();
      },
    });
    return () => {
      untrack();
      action.current = null;
      gesture.current = undefined;
      power.current = 0;
    };
  }, [action, camera, gl, interactive, invalidate]);

  useFrame((_, dt) => {
    let moving = balls.current.some(poolBallMoves);
    if (interactive && moving) {
      remainder.current += Math.min(0.08, dt);
      while (remainder.current >= poolStepSeconds && moving) {
        balls.current = stepPoolPhysics(balls.current).balls;
        remainder.current -= poolStepSeconds;
        moving = balls.current.some(poolBallMoves);
      }
    }
    if (!moving) remainder.current = 0;

    let white = balls.current.find(({ number }) => number === 0);
    if (!white && !moving) {
      white = respotHomeCue(balls.current);
      if (white) balls.current = [white, ...balls.current];
    }

    for (const group of groups.current) {
      if (group) group.visible = false;
    }
    for (const ball of balls.current) {
      const group = groups.current[ball.number];
      if (!group) continue;
      group.visible = true;
      group.position.set(ball.position.x, 0, -ball.position.y);
      const { x, y, z, w } = ball.orientation ?? poolIdentityOrientation;
      spheres.current[ball.number]?.quaternion.set(x, z, -y, w);
    }

    if (cue.current) {
      cue.current.visible =
        Boolean(white && !poolBallMoves(white)) &&
        gesture.current?.kind !== "ball";
      if (white)
        cue.current.position.set(white.position.x, 0, -white.position.y);
      cue.current.rotation.y = Math.atan2(aim.current.y, aim.current.x);
    }
    if (shaft.current) shaft.current.position.x = -cuePullback(power.current);
    if (moving && interactive) invalidate();
  });

  return (
    <>
      <PoolLight />
      <group position={homeTableStations.pool} scale={2.8}>
        <group position={[-length / 2, 0, width / 2]}>
          <PoolSet floor={poolFloor} spread={1.45} />
          {homeStanding
            .slice(0, guests)
            .map(({ at: [x, z], ...look }, index) => (
              <Pawn
                key={look.color}
                {...look}
                position={[length / 2 + x, poolFloor, -width / 2 + z]}
                facing={Math.atan2(-x, -z)}
                scale={1.32}
                phase={index + 1}
                shadow="#a55300"
              />
            ))}
        </group>
      </group>
      <group
        position={homeTableStations.pool}
        rotation={[0, -0.12, 0]}
        scale={2.8}
      >
        <group ref={table} position={[-length / 2, 0, width / 2]}>
          <PoolTable onDraw={onDraw} />
          {homePoolRack.map((ball) => (
            <PoolBallModel
              key={ball.number}
              {...ball}
              groupRef={(group) => {
                groups.current[ball.number] = group;
              }}
              sphereRef={(sphere) => {
                spheres.current[ball.number] = sphere;
              }}
            />
          ))}
          <group ref={cue} position={[homeCueSpot.x, 0, -homeCueSpot.y]}>
            <PoolCueModel
              position={neutral}
              shot={{ direction: breakDirection, power: 0, tipOffset: neutral }}
              showSpin={false}
              shaftRef={shaft}
            />
          </group>
        </group>
      </group>
    </>
  );
}
