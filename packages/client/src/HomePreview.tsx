import { Canvas, useFrame } from "@react-three/fiber";
import { poolTable, type RoomGame } from "@tabletop-arcade/shared";
import { useRef } from "react";
import type { Group } from "three";
import { AirHockeyMallet, AirHockeyPuck } from "./AirHockeyPieces";
import { AirHockeyRink } from "./AirHockeyRink";
import { BlackjackPreviewPieces } from "./BlackjackPreviewPieces";
import { BlackjackSurface } from "./BlackjackSurface";
import { Carrier, Escort, Sky } from "./Flight";
import { recruited } from "./Flock";
import { homePoolRack } from "./homePoolMotion";
import { PoolBallModel } from "./PoolPieces";
import PoolTable from "./PoolTable";

function Flight({ game }: { game: RoomGame }) {
  const ref = useRef<Group>(null),
    start = useRef<number>(undefined),
    flip = useRef(-10);

  useFrame(({ clock, pointer, size }) => {
    const t = clock.elapsedTime;
    start.current ??= t;
    const enter = Math.max(0, 1 - (t - start.current) * 1.25) ** 3;
    const roll = Math.min(1, (performance.now() / 1000 - flip.current) / 1.1);

    if (!ref.current) return;
    const compact = size.width / size.height < 1.22;
    ref.current.position.set(
      (compact ? 0 : 1.85) + enter * 7,
      (compact ? 1.35 : 0.56) +
        Math.sin(t * 1.9) * 0.095 +
        Math.sin(roll * Math.PI) * 0.7,
      0,
    );
    ref.current.rotation.set(
      0.45 + pointer.y * 0.09,
      -1.09 +
        pointer.x * 0.17 +
        Math.sin(t * 0.66) * 0.08 +
        Math.PI * 2 * roll * roll * (3 - 2 * roll),
      -0.09 + 0.045 * Math.sin(t * 1.5),
    );
    ref.current.scale.setScalar(
      compact
        ? Math.min(0.65, (size.width / size.height) * 1.1)
        : Math.min(1, (size.width / size.height) * 0.65),
    );
  });
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Three.js node for a decorative spin.
    <group
      ref={ref}
      onClick={() => {
        flip.current = performance.now() / 1000;
      }}
    >
      <Carrier game={game}>
        <group position={[0, 0.01, -0.57]}>
          {game === "blackjack" ? (
            <group rotation={[0, Math.PI / 2, 0]} scale={0.35}>
              <BlackjackSurface miniature />
              <BlackjackPreviewPieces interactive={false} />
            </group>
          ) : game === "pool" ? (
            <group rotation={[0, Math.PI / 2, 0]} scale={1.27}>
              <group position={[-poolTable.length / 2, 0, poolTable.width / 2]}>
                <PoolTable showFloor={false} />
                {homePoolRack.map((b) => (
                  <PoolBallModel key={b.number} {...b} />
                ))}
              </group>
            </group>
          ) : (
            <group scale={1.62}>
              <AirHockeyRink />
              <AirHockeyMallet seat={0} position={{ x: 0.1, y: 0.53 }} />
              <AirHockeyMallet seat={1} position={{ x: -0.1, y: -0.53 }} />
              <AirHockeyPuck position={{ x: 0.1, y: -0.1 }} />
            </group>
          )}
        </group>
      </Carrier>
    </group>
  );
}
export default function HomePreview({ game }: { game: RoomGame }) {
  return (
    <Canvas camera={{ position: [0, 0, 11], fov: 38, far: 70 }} dpr={[1, 1.5]}>
      <hemisphereLight args={["#fffbf5", "#e3b2ff", 1.72]} />
      <directionalLight
        position={[-4, 8, 4]}
        intensity={2.05}
        color="#fff3df"
      />
      <directionalLight position={[3, 4, -5]} intensity={2.4} color="#fff7ad" />
      <Sky home game={game} />
      {(["blackjack", "pool", "air_hockey"] as const)
        .filter(recruited)
        .map((g, i) => (
          <Escort
            key={g}
            game={g}
            p={[0.4 + i * 0.94, 2.67 + 0.21 * Math.sin(i * 2), -0.7]}
            yaw={-0.41}
            tilt={-0.06}
            size={0.277}
          />
        ))}
      <Flight key={game} game={game} />
    </Canvas>
  );
}
