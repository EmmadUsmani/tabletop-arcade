import { useFrame, useThree } from "@react-three/fiber";
import {
  type AirHockeySeat,
  airHockeyStepMs,
  airHockeyTable,
  clampAirHockeyMallet,
  createAirHockey,
  stepAirHockey,
  type Vector2,
} from "@tabletop-arcade/shared";
import { useEffect, useRef } from "react";
import type { Group, Mesh } from "three";
import { AirHockeyMallet, AirHockeyPuck } from "./AirHockeyPieces";
import { AirHockeyLight, AirHockeyRink, airHockeyFloor } from "./AirHockeyRink";
import { Pawn } from "./design/Pawn";
import { seatPair } from "./design/palette";
import { AirHockeySet } from "./design/SetPieces";
import { trackHomePointer } from "./homePlaygroundPointer";
import { homeTableStations } from "./homeTableFlight";

const initial = createAirHockey();
const stepSeconds = airHockeyStepMs / 1000;
const seats = [0, 1] as const;

export function HomeAirHockey({
  interactive,
  onDraw,
}: {
  interactive: boolean;
  onDraw?: () => void;
}) {
  const { camera, gl, invalidate } = useThree();
  const table = useRef<Group>(null);
  const puck = useRef<Mesh>(null);
  const mallets = useRef<(Group | null)[]>([]);
  const state = useRef(initial);
  const targets = useRef<[Vector2, Vector2]>([...initial.mallets]);
  const remainder = useRef(0);

  useEffect(() => {
    const surface = table.current;
    if (!interactive || !surface) return;
    const canvas = gl.domElement;
    let held: { seat: AirHockeySeat; x: number; y: number } | undefined;

    function malletAt(x: number, y: number) {
      return seats.find((seat) => {
        const position = state.current.mallets[seat];
        return (
          Math.hypot(position.x - x, position.y - y) <
          airHockeyTable.malletRadius * 1.22
        );
      });
    }

    const untrack = trackHomePointer(canvas, camera, surface, 0.033, {
      start({ x, z }) {
        const seat = malletAt(x, z);
        if (seat === undefined) return false;
        const mallet = state.current.mallets[seat];
        held = { seat, x: mallet.x - x, y: mallet.y - z };
        targets.current[seat] = mallet;
        canvas.style.cursor = "grabbing";
        return true;
      },
      move({ x, z }, _event, dragging) {
        if (dragging && held) {
          targets.current[held.seat] = clampAirHockeyMallet(held.seat, {
            x: x + held.x,
            y: z + held.y,
          });
          invalidate();
        } else {
          canvas.style.cursor = malletAt(x, z) === undefined ? "" : "grab";
        }
      },
      finish(released) {
        if (!released && held)
          targets.current[held.seat] = state.current.mallets[held.seat];
        held = undefined;
        canvas.style.cursor = "";
        invalidate();
      },
    });
    return () => {
      untrack();
      if (held) targets.current[held.seat] = state.current.mallets[held.seat];
    };
  }, [camera, gl, interactive, invalidate]);

  useFrame((_, dt) => {
    if (!interactive) return;
    remainder.current += Math.min(dt, 0.08);
    while (remainder.current >= stepSeconds) {
      const next = stepAirHockey(state.current, targets.current, 0);
      remainder.current -= stepSeconds;
      if (next.rally !== state.current.rally) {
        state.current = initial;
        targets.current = [...initial.mallets];
        break;
      }
      state.current = next;
    }

    const frame = state.current;
    puck.current?.position.set(frame.puck.x, 0.01, frame.puck.y);
    for (const seat of seats) {
      const { x, y } = frame.mallets[seat];
      mallets.current[seat]?.position.set(x, 0, y);
    }
    // Park once the puck is creeping and both mallets reached their targets.
    const rolling = Math.hypot(frame.velocity.x, frame.velocity.y) > 0.055;
    const tracking = seats.some((seat) => {
      const { x, y } = frame.mallets[seat];
      return (
        Math.hypot(x - targets.current[seat].x, y - targets.current[seat].y) >
        0.0001
      );
    });
    if (rolling || tracking || frame.cornerStallTicks > 0) {
      invalidate();
    } else {
      state.current = { ...frame, velocity: initial.velocity };
      remainder.current = 0;
    }
  });

  return (
    <>
      <group position={homeTableStations.air_hockey} scale={3.25}>
        <AirHockeyLight />
        <AirHockeySet floor={airHockeyFloor} spread={1.75} />
        <Pawn
          color={seatPair[1]}
          hat="phones"
          hatColor="#1f1140"
          position={[-1.68, airHockeyFloor, -0.12]}
          facing={1.45}
          scale={1.22}
          phase={1}
          shadow="#26108f"
        />
        <Pawn
          color={seatPair[0]}
          hat="cap"
          hatColor="#ffffff"
          position={[1.68, airHockeyFloor, 0.1]}
          facing={-1.35}
          scale={1.22}
          phase={2}
          shadow="#26108f"
        />
      </group>
      <group
        ref={table}
        position={homeTableStations.air_hockey}
        rotation={[0, 1.44, 0]}
        scale={3.25}
      >
        <AirHockeyRink onDraw={onDraw} />
        <AirHockeyPuck position={initial.puck} meshRef={puck} />
        {seats.map((seat) => (
          <AirHockeyMallet
            key={seat}
            position={initial.mallets[seat]}
            seat={seat}
            groupRef={(group) => {
              mallets.current[seat] = group;
            }}
          />
        ))}
      </group>
    </>
  );
}
