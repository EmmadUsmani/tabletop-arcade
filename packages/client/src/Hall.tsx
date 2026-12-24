import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { poolTable, type RoomGame } from "@tabletop-arcade/shared";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import { type Group, PerspectiveCamera } from "three";
import { AirHockeyMallet, AirHockeyPuck } from "./AirHockeyPieces";
import { AirHockeyRink } from "./AirHockeyRink";
import { BlackjackPreviewPieces } from "./BlackjackPreviewPieces";
import { BlackjackSurface } from "./BlackjackSurface";
import { homePoolRack } from "./homePoolMotion";
import { Inn } from "./Inn";
import { Light, Shade } from "./Light";
import { PoolBallModel, PoolCueModel } from "./PoolPieces";
import PoolTable from "./PoolTable";

function Framing() {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    camera.fov =
      (2 *
        Math.atan((1.6 * Math.tan(Math.PI / 10)) / (size.width / size.height)) *
        180) /
      Math.PI;
    camera.lookAt(0, 1.2, 0);
    camera.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}
function Lift({
  selected,
  children,
}: {
  selected: boolean;
  children: ReactNode;
}) {
  const ref = useRef<Group>(null);
  const { invalidate } = useThree();
  useFrame((_, dt) => {
    const obj = ref.current;
    if (!obj) return;
    const goal = selected ? 0.18 : 0;
    if (Math.abs(obj.position.y - goal) < 0.001) return;
    const jump = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    obj.position.y +=
      (goal - obj.position.y) *
      (jump ? 1 : 1 - Math.exp(-Math.min(dt, 0.04) * 18));
    invalidate();
  });
  return <group ref={ref}>{children}</group>;
}
export default function Hall({ game }: { game: RoomGame }) {
  return (
    <Canvas
      aria-hidden="true"
      camera={{ position: [0, 3.4, 11], fov: 36 }}
      shadows="percentage"
      frameloop="demand"
      dpr={[1, 1.5]}
    >
      <Framing />
      <Inn view="hall" />
      <Light />
      <Lift selected={game === "blackjack"}>
        <group position={[-3.86, 0, 0]} scale={0.304}>
          <Shade w={15} d={11} y={-1.32} />
          <BlackjackSurface />
          <BlackjackPreviewPieces interactive={false} />
        </group>
      </Lift>
      <Lift selected={game === "pool"}>
        <group position={[0, 0, 0]} rotation={[0, -0.32, 0]} scale={1.15}>
          <Shade w={4.5} d={3.1} y={-0.735} />
          <group position={[-poolTable.length / 2, 0, poolTable.width / 2]}>
            <PoolTable showFloor={false} />
            {homePoolRack.map((ball) => (
              <PoolBallModel key={ball.number} {...ball} />
            ))}
            <PoolCueModel
              position={{ x: 0.99, y: poolTable.width / 2 }}
              shot={{
                direction: { x: 1, y: 0 },
                tipOffset: { x: 0, y: 0 },
                power: 0.3,
              }}
              showSpin={false}
            />
          </group>
        </group>
      </Lift>
      <Lift selected={game === "air_hockey"}>
        <group position={[3.86, 0, 0]} rotation={[0, 1.2, 0]} scale={1.38}>
          <Shade w={2.4} d={3.35} y={-0.44} />
          <AirHockeyRink />
          <AirHockeyMallet position={{ x: -0.1, y: 0.64 }} seat={0} />
          <AirHockeyMallet position={{ x: 0.19, y: -0.59 }} seat={1} />
          <AirHockeyPuck position={{ x: -0.11, y: 0.12 }} />
        </group>
      </Lift>
    </Canvas>
  );
}
